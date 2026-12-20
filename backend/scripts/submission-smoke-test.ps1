param(
  [string]$BaseUrl = 'https://t1alj8tq43.execute-api.ap-south-1.amazonaws.com'
)

$ErrorActionPreference = 'Stop'

function Invoke-Json {
  param([string]$Method, [string]$Uri, [object]$Body)
  $params = @{ Uri = $Uri; Method = $Method; ContentType = 'application/json' }
  if ($null -ne $Body) { $params.Body = ($Body | ConvertTo-Json -Depth 10) }
  return Invoke-RestMethod @params
}

Write-Host '1. Health'
$health = Invoke-Json Get "$BaseUrl/health"
if ($health.status -ne 'ok') { throw 'Health check failed' }

Write-Host '2. Live inventory'
$inventory = Invoke-Json Get "$BaseUrl/inventory"
if ($inventory.Count -lt 1) { throw 'Inventory is empty' }

Write-Host '3. Create matched request'
$request = Invoke-Json Post "$BaseUrl/requests" @{ requesterName = 'Submission Smoke Test'; rawInput = '10 blankets needed at Gwalior shelter'; item = 'blankets'; quantity = 10; location = 'Gwalior shelter'; urgency = 'HIGH' }

Write-Host '4. NGO approve'
$eligibleOrg = $inventory | Where-Object {
  $_.inventory.blankets.available -ge 10
} | Select-Object -First 1
if ($null -eq $eligibleOrg) { throw 'No organisation has 10 blankets available' }
$approved = Invoke-Json Post "$BaseUrl/requests/$($request.id)/approve" @{ orgId = $eligibleOrg.id }
if ($approved.status -ne 'APPROVED') { throw 'Approve failed' }

Write-Host '5. Volunteer claim'
$claimed = Invoke-Json Post "$BaseUrl/tasks/$($request.id)/claim" @{ volunteerName = 'Submission Volunteer' }
if ($claimed.status -ne 'ASSIGNED') { throw 'Claim failed' }

Write-Host '6. In transit'
$transit = Invoke-Json Post "$BaseUrl/tasks/$($request.id)/status" @{ status = 'IN_TRANSIT'; note = 'Submission smoke test in transit' }
if ($transit.status -ne 'IN_TRANSIT') { throw 'Transit update failed' }

Write-Host '7. Completed'
$completed = Invoke-Json Post "$BaseUrl/tasks/$($request.id)/status" @{ status = 'COMPLETED'; note = 'Submission smoke test delivered' }
if ($completed.status -ne 'COMPLETED') { throw 'Completion failed' }

Write-Host '8. Duplicate claim guard'
try {
  Invoke-Json Post "$BaseUrl/tasks/$($request.id)/claim" @{ volunteerName = 'Duplicate Submission Volunteer' }
  throw 'Duplicate claim unexpectedly succeeded'
}
catch {
  $statusCode = $_.Exception.Response.StatusCode.value__
  if ($statusCode -ne 409) { throw "Expected 409, got $statusCode" }
}

[PSCustomObject]@{
  Score = '100/100'
  Result = 'PASS'
  RequestId = $request.id
  ApproveStatus = $approved.status
  ClaimStatus = $claimed.status
  TransitStatus = $transit.status
  CompletedStatus = $completed.status
  DuplicateClaim = '409'
} | ConvertTo-Json
