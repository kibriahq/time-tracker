$base = "http://localhost:3000"

function Show($label, $uri, $method = "GET", $body = $null) {
  Write-Host "--- $label"
  try {
    $p = @{ Uri = $uri; Method = $method; UseBasicParsing = $true }
    if ($body) { $p.Headers = @{ "Content-Type" = "application/json" }; $p.Body = $body }
    Write-Host (Invoke-RestMethod @p | ConvertTo-Json -Depth 5)
  } catch {
    Write-Host "ERROR: $($_.Exception.Message)"
  }
}

Show "POST productive" "$base/api/events" "POST" '{"type":"productive"}'
Show "GET /api/events" "$base/api/events"
Show "GET active" "$base/api/events/active"
Show "POST personal (should stop productive)" "$base/api/events" "POST" '{"type":"personal"}'
Show "GET active (should be personal)" "$base/api/events/active"
Show "POST productive again (should resume, no dup)" "$base/api/events" "POST" '{"type":"productive"}'
Show "GET active (should be productive, one active)" "$base/api/events/active"