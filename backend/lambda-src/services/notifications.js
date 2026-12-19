/**
 * Notifications — in-memory log locally; SNS when SNS_TOPIC_ARN is set.
 * Day 3 optional polish from the team work plan.
 */

const logger = require('./logger');

const inbox = [];

function listNotifications(filter = {}) {
  return inbox.filter((n) => {
    if (filter.recipientId && n.recipientId !== filter.recipientId) return false;
    if (filter.type && n.type !== filter.type) return false;
    return true;
  });
}

function clearNotifications() {
  inbox.length = 0;
}

async function publishSns(message, subject) {
  const topicArn = process.env.SNS_TOPIC_ARN;
  if (!topicArn) return { sent: false, channel: 'memory' };

  try {
    const { SNSClient, PublishCommand } = require('@aws-sdk/client-sns');
    const client = new SNSClient({ region: process.env.AWS_REGION || 'ap-south-1' });
    await client.send(
      new PublishCommand({
        TopicArn: topicArn,
        Subject: subject || 'SheetSetu AI',
        Message: typeof message === 'string' ? message : JSON.stringify(message),
      })
    );
    return { sent: true, channel: 'sns' };
  } catch (err) {
    logger.warn('SNS publish failed; kept in memory', { error: err.message });
    return { sent: false, channel: 'memory', error: err.message };
  }
}

/**
 * @param {{ recipientId: string, type: string, message: string, meta?: object }} note
 */
async function notify(note) {
  const record = {
    id: `ntf-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    recipientId: note.recipientId,
    type: note.type,
    message: note.message,
    meta: note.meta || {},
    deliveryStatus: 'pending',
    createdAt: new Date().toISOString(),
  };

  const sns = await publishSns(
    { ...record },
    `SheetSetu: ${note.type}`
  );
  record.deliveryStatus = sns.sent ? 'sent' : 'logged';
  record.channel = sns.channel;
  inbox.push(record);

  logger.info('notification', {
    type: record.type,
    recipientId: record.recipientId,
    channel: record.channel,
  });

  return record;
}

async function notifyRequestApproved(request, assignment) {
  return notify({
    recipientId: request.requesterId,
    type: 'request_approved',
    message: `Your request for ${request.reservedQuantity || request.quantity} ${request.item}(s) was approved.`,
    meta: { requestId: request.id, assignmentId: assignment?.id },
  });
}

async function notifyTaskOpen(assignment) {
  return notify({
    recipientId: 'volunteers',
    type: 'task_open',
    message: `New delivery task: ${assignment.quantity} ${assignment.item}(s).`,
    meta: { assignmentId: assignment.id, requestId: assignment.requestId },
  });
}

async function notifyDeliveryCompleted(request) {
  return notify({
    recipientId: request.requesterId,
    type: 'delivery_completed',
    message: `Delivery confirmed for ${request.quantity} ${request.item}(s).`,
    meta: { requestId: request.id },
  });
}

module.exports = {
  notify,
  listNotifications,
  clearNotifications,
  notifyRequestApproved,
  notifyTaskOpen,
  notifyDeliveryCompleted,
};
