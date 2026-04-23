#!/usr/bin/env bash
# Point stage007.tazaker.co (or DOMAIN arg) A record at this host's public IPv4 in Route53 hosted zone tazaker.co.
# Usage: AWS_PROFILE_ROUTE53=myprofile ./scripts/route53-point-stage007.sh [subdomain.tazaker.co]
# Requires: aws CLI, credentials for the profile. On EC2, public IP is read from instance metadata.

set -euo pipefail

DOMAIN="${1:-stage007.tazaker.co}"
AWS_PROFILE_ROUTE53="${AWS_PROFILE_ROUTE53:-tazakerV3}"

ec2_public_ipv4() {
  local token ip
  token=$(curl -fsS -X PUT "http://169.254.169.254/latest/api/token" \
    -H "X-aws-ec2-metadata-token-ttl-seconds: 21600" 2>/dev/null || true)
  if [[ -n "$token" ]]; then
    ip=$(curl -fsS -H "X-aws-ec2-metadata-token: $token" \
      http://169.254.169.254/latest/meta-data/public-ipv4 2>/dev/null || true)
  else
    ip=$(curl -fsS --connect-timeout 3 http://169.254.169.254/latest/meta-data/public-ipv4 2>/dev/null || true)
  fi
  [[ -n "$ip" ]] && echo "$ip"
}

PUBLIC_IP="$(ec2_public_ipv4 || true)"
if [[ -z "$PUBLIC_IP" ]]; then
  echo "route53-point: could not detect EC2 public IPv4 (not on EC2 or no public IP?). Set A record manually: $DOMAIN -> <server IP>"
  exit 0
fi

if ! command -v aws &>/dev/null; then
  echo "route53-point: aws CLI not installed. Set A record manually: $DOMAIN -> $PUBLIC_IP"
  exit 0
fi

ZONE_ID=$(aws route53 list-hosted-zones --profile "$AWS_PROFILE_ROUTE53" \
  --query "HostedZones[?Name=='tazaker.co.'].Id" --output text 2>/dev/null | head -1)
ZONE_ID="${ZONE_ID#/hostedzone/}"
ZONE_ID="${ZONE_ID%/}"

if [[ -z "$ZONE_ID" ]]; then
  echo "route53-point: hosted zone tazaker.co not found (profile $AWS_PROFILE_ROUTE53). Set A record manually: $DOMAIN -> $PUBLIC_IP"
  exit 0
fi

BATCH=$(printf '{"Comment":"route53-point-stage007","Changes":[{"Action":"UPSERT","ResourceRecordSet":{"Name":"%s.","Type":"A","TTL":300,"ResourceRecords":[{"Value":"%s"}]}}]}' "${DOMAIN}." "$PUBLIC_IP")

if aws route53 change-resource-record-sets --hosted-zone-id "$ZONE_ID" --change-batch "$BATCH" --profile "$AWS_PROFILE_ROUTE53"; then
  echo "route53-point: $DOMAIN -> $PUBLIC_IP (OK)"
else
  echo "route53-point: AWS change failed. In Route53 console: A record $DOMAIN -> $PUBLIC_IP"
  exit 1
fi
