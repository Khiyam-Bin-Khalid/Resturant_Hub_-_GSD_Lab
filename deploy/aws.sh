#!/usr/bin/env bash
# Restaurant HUB on AWS: EC2 + S3 + IAM role + CloudWatch. Safe to re-run; resources are found by name/tag.
# Usage: deploy/aws.sh check|infra|app|https|status|ssh|stop|start|destroy
set -euo pipefail
export AWS_REGION="${AWS_REGION:-ap-southeast-2}" AWS_PAGER=""
NAME=restaurant-hub
EXPECTED_ACCOUNT="${EXPECTED_ACCOUNT:-990721139379}"   # refuse to touch any other AWS account
TYPE="${INSTANCE_TYPE:-t3.micro}"
DB_PREFIX="${DB_PREFIX:-restaurant_hub_aws}"     # separate from the databases used in local development
KEY="$HOME/.ssh/$NAME-aws"
REMOTE=/opt/restaurant-hub
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

say() { printf '\n==> %s\n' "$*"; }
die() { printf 'ERROR: %s\n' "$*" >&2; exit 1; }
account() { aws sts get-caller-identity --query Account --output text; }
bucket() { echo "$NAME-menus-$(account | sha256sum | cut -c1-12)"; }
instance() {
  aws ec2 describe-instances --filters "Name=tag:Name,Values=$NAME" \
    "Name=instance-state-name,Values=pending,running,stopping,stopped" \
    --query "Reservations[].Instances[].$1" --output text
}
host() { local ip; ip=$(instance PublicIpAddress); [[ -n $ip && $ip != None ]] || die "no running server"; echo "$ip"; }
SSH_OPTS=(-i "$KEY" -o StrictHostKeyChecking=accept-new -o "UserKnownHostsFile=$HOME/.ssh/$NAME-known-hosts" -o ConnectTimeout=10 -o ServerAliveInterval=30)
remote() { ssh "${SSH_OPTS[@]}" "ubuntu@$(host)" "$@"; }

allow_ssh() {  # SSH is open to the current public IP only
  local sg=$1 ip old
  ip=$(curl -fsS https://checkip.amazonaws.com)
  for old in $(aws ec2 describe-security-groups --group-ids "$sg" \
      --query 'SecurityGroups[0].IpPermissions[?FromPort==`22`].IpRanges[].CidrIp' --output text); do
    [[ $old == "$ip/32" ]] && return
    aws ec2 revoke-security-group-ingress --group-id "$sg" --protocol tcp --port 22 --cidr "$old" >/dev/null
  done
  aws ec2 authorize-security-group-ingress --group-id "$sg" --protocol tcp --port 22 --cidr "$ip/32" >/dev/null
}
sg_id() {
  aws ec2 describe-security-groups --filters "Name=group-name,Values=$NAME-sg" \
    --query 'SecurityGroups[0].GroupId' --output text
}

check() {
  aws sts get-caller-identity --output table
  say "Servers already in $AWS_REGION"
  aws ec2 describe-instances --query 'Reservations[].Instances[].[InstanceId,State.Name,InstanceType]' --output text
  say "Plan and credits"
  aws freetier get-account-plan-state --region us-east-1 || echo "(not available)"
  say "Free-tier eligible instance types"
  aws ec2 describe-instance-types --filters Name=free-tier-eligible,Values=true \
    --query 'InstanceTypes[].[InstanceType,MemoryInfo.SizeInMiB]' --output text
}

infra() {
  local b sg vpc id ami tmp
  tmp=$(mktemp -d); trap "rm -rf '$tmp'" EXIT
  b=$(bucket)

  say "S3 bucket $b"
  if ! aws s3api head-bucket --bucket "$b" 2>/dev/null; then
    if [[ $AWS_REGION == us-east-1 ]]; then aws s3api create-bucket --bucket "$b" >/dev/null
    else aws s3api create-bucket --bucket "$b" --create-bucket-configuration "LocationConstraint=$AWS_REGION" >/dev/null; fi
  fi
  # Displays load images straight from S3: only menus/* is publicly readable; no public listing or writes.
  aws s3api put-public-access-block --bucket "$b" --public-access-block-configuration \
    BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=false,RestrictPublicBuckets=false
  aws s3api put-bucket-policy --bucket "$b" --policy "{\"Version\":\"2012-10-17\",\"Statement\":[{\"Sid\":\"ReadMenus\",\"Effect\":\"Allow\",\"Principal\":\"*\",\"Action\":\"s3:GetObject\",\"Resource\":\"arn:aws:s3:::$b/restaurant-hub/menus/*\"}]}"

  say "IAM role"
  aws iam get-role --role-name "$NAME-ec2" >/dev/null 2>&1 || aws iam create-role --role-name "$NAME-ec2" \
    --assume-role-policy-document '{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"Service":"ec2.amazonaws.com"},"Action":"sts:AssumeRole"}]}' >/dev/null
  aws iam put-role-policy --role-name "$NAME-ec2" --policy-name menus-bucket --policy-document "{\"Version\":\"2012-10-17\",\"Statement\":[{\"Effect\":\"Allow\",\"Action\":[\"s3:PutObject\",\"s3:GetObject\",\"s3:DeleteObject\"],\"Resource\":\"arn:aws:s3:::$b/restaurant-hub/*\"},{\"Effect\":\"Allow\",\"Action\":\"s3:ListBucket\",\"Resource\":\"arn:aws:s3:::$b\"}]}"
  aws iam attach-role-policy --role-name "$NAME-ec2" --policy-arn arn:aws:iam::aws:policy/CloudWatchAgentServerPolicy
  if ! aws iam get-instance-profile --instance-profile-name "$NAME-ec2" >/dev/null 2>&1; then
    aws iam create-instance-profile --instance-profile-name "$NAME-ec2" >/dev/null
    aws iam add-role-to-instance-profile --instance-profile-name "$NAME-ec2" --role-name "$NAME-ec2"
    sleep 15   # IAM propagation
  fi

  say "SSH key and firewall"
  [[ -f $KEY ]] || ssh-keygen -q -t ed25519 -N '' -C "$NAME" -f "$KEY"
  aws ec2 describe-key-pairs --key-names "$NAME" >/dev/null 2>&1 ||
    aws ec2 import-key-pair --key-name "$NAME" --public-key-material "fileb://$KEY.pub" >/dev/null
  vpc=$(aws ec2 describe-vpcs --filters Name=is-default,Values=true --query 'Vpcs[0].VpcId' --output text)
  [[ $vpc != None ]] || die "no default VPC in $AWS_REGION"
  sg=$(sg_id)
  if [[ $sg == None ]]; then
    sg=$(aws ec2 create-security-group --group-name "$NAME-sg" --description "Restaurant HUB web" --vpc-id "$vpc" --query GroupId --output text)
    aws ec2 authorize-security-group-ingress --group-id "$sg" --protocol tcp --port 80 --cidr 0.0.0.0/0 >/dev/null
    aws ec2 authorize-security-group-ingress --group-id "$sg" --protocol tcp --port 443 --cidr 0.0.0.0/0 >/dev/null
  fi
  allow_ssh "$sg"

  say "EC2 server ($TYPE)"
  id=$(instance InstanceId)
  if [[ -z $id ]]; then
    ami=$(aws ssm get-parameter --name /aws/service/canonical/ubuntu/server/24.04/stable/current/amd64/hvm/ebs-gp3/ami-id --query Parameter.Value --output text)
    # Hop limit 2 lets containers obtain the IAM role credentials; IMDSv2 is required.
    id=$(aws ec2 run-instances --image-id "$ami" --instance-type "$TYPE" --key-name "$NAME" \
      --security-group-ids "$sg" --associate-public-ip-address --iam-instance-profile "Name=$NAME-ec2" \
      --metadata-options HttpTokens=required,HttpPutResponseHopLimit=2 \
      --credit-specification CpuCredits=standard \
      --block-device-mappings '[{"DeviceName":"/dev/sda1","Ebs":{"VolumeSize":20,"VolumeType":"gp3","Encrypted":true}}]' \
      --user-data file://deploy/user-data.sh \
      --tag-specifications "ResourceType=instance,Tags=[{Key=Name,Value=$NAME}]" "ResourceType=volume,Tags=[{Key=Name,Value=$NAME}]" \
      --query 'Instances[0].InstanceId' --output text)
  fi
  aws ec2 wait instance-running --instance-ids "$id"

  say "CloudWatch alarms"
  local a=(--statistic Average --period 300 --evaluation-periods 2 --dimensions "Name=InstanceId,Value=$id")
  aws cloudwatch put-metric-alarm --alarm-name "$NAME-cpu-high" --namespace AWS/EC2 --metric-name CPUUtilization --threshold 80 --comparison-operator GreaterThanThreshold "${a[@]}"
  aws cloudwatch put-metric-alarm --alarm-name "$NAME-vm-status" --namespace AWS/EC2 --metric-name StatusCheckFailed --threshold 0 --comparison-operator GreaterThanThreshold "${a[@]}"
  aws cloudwatch put-metric-alarm --alarm-name "$NAME-memory-high" --namespace RestaurantHub --metric-name mem_used_percent --threshold 90 --comparison-operator GreaterThanThreshold "${a[@]}"
  echo "server $id at $(host)"
}

app() {
  [[ -f server/.env ]] || die "server/.env is missing"
  allow_ssh "$(sg_id)"
  say "Waiting for first-boot setup"
  local i ready=
  for i in {1..60}; do
    remote test -f /var/lib/cloud/instance/restaurant-hub-ready 2>/dev/null && { ready=1; break; }; sleep 10
  done
  [[ $ready ]] || die "setup did not finish; see /var/log/cloud-init-output.log on the server"

  say "Copying the project"
  local keep=()
  remote test -f "$REMOTE/nginx/certs/fullchain.pem" && keep=(--exclude /nginx/conf.d/restaurant-hub.conf)
  rsync -az --delete -e "ssh ${SSH_OPTS[*]@Q}" --exclude node_modules --exclude dist --exclude '.env' --exclude '.env.*' \
    --exclude '/nginx/certs/*' --exclude '/nginx/acme/*' "${keep[@]}" client server nginx docker-compose.yml "ubuntu@$(host):$REMOTE/"
  # Production settings: local secrets, minus development/Cloudinary values, plus AWS. Never printed.
  { grep -vE '^(NODE_ENV|CLIENT_ORIGIN|CLOUDINARY_[A-Z_]+|S3_[A-Z_]+|AWS_[A-Z_]+|CLOUD_PROVIDER|VM_NAME|VM_DETAILS|MONGODB_DB_PREFIX)=' server/.env
    printf '\nNODE_ENV=production\nS3_BUCKET=%s\nAWS_REGION=%s\nS3_PREFIX=restaurant-hub\nMONGODB_DB_PREFIX=%s\nCLOUD_PROVIDER=Amazon Web Services\nVM_NAME=Amazon EC2\nVM_DETAILS=Ubuntu 24.04 LTS · %s\n' \
      "$(bucket)" "$AWS_REGION" "$DB_PREFIX" "$TYPE"
  } | remote "umask 077; cat > $REMOTE/server/.env"

  say "Building and starting containers (slow on a small server)"
  # One build at a time: the server has 1 GB RAM.
  remote "cd $REMOTE && for s in \$(docker compose config --services); do docker compose build -q \$s || exit 1; done && docker compose up -d" || {
    remote "cd $REMOTE && docker compose ps -a && docker compose logs --tail 25" || true; die "containers did not start"; }
  status
}

https() {  # Accepts the Let's Encrypt subscriber agreement: run only with the user's agreement.
  [[ ${1:-} == --agree-tos ]] || die "pass --agree-tos after the user accepts the Let's Encrypt terms"
  local d; d="$(host | tr . -).sslip.io"
  remote "set -e; cd $REMOTE
    sudo apt-get install -y -qq certbot >/dev/null
    sudo certbot certonly --webroot -w $REMOTE/nginx/acme -d $d --agree-tos --register-unsafely-without-email -n
    sudo install -m 644 /etc/letsencrypt/live/$d/fullchain.pem nginx/certs/fullchain.pem
    sudo install -m 600 /etc/letsencrypt/live/$d/privkey.pem nginx/certs/privkey.pem
    sed 's/restauranthub.example.com/$d/g' nginx/https.conf.example > nginx/conf.d/restaurant-hub.conf
    docker compose exec -T nginx nginx -t && docker compose restart nginx"
  echo "https://$d"
}

ssh_() { allow_ssh "$(sg_id)"; remote "$@"; }   # run a command on the server

status() {
  local ip; ip=$(host); allow_ssh "$(sg_id)"
  remote "cd $REMOTE && docker compose ps --format 'table {{.Name}}\t{{.Status}}'; free -m | head -3"
  say "Health (http://$ip)"
  curl -sSL --max-time 20 "http://$ip/api/health" || true; echo
  say "Database and storage"
  remote "docker exec restaurant-hub-restaurant wget -qO- 'http://127.0.0.1:8002/health?deep=1'" || echo "deep check failed"
  echo
}

stop() { aws ec2 stop-instances --instance-ids "$(instance InstanceId)" --output text; }
start() {
  local id; id=$(instance InstanceId)
  aws ec2 start-instances --instance-ids "$id" >/dev/null; aws ec2 wait instance-running --instance-ids "$id"
  echo "The public IP may have changed: http://$(host)"
}

destroy() {  # Permanently deletes the server, menu images, role and firewall.
  [[ ${1:-} == --yes-delete-everything ]] || die "pass --yes-delete-everything to confirm"
  local id sg; id=$(instance InstanceId); sg=$(sg_id)
  if [[ -n $id ]]; then aws ec2 terminate-instances --instance-ids "$id" >/dev/null; aws ec2 wait instance-terminated --instance-ids "$id"; fi
  [[ $sg == None ]] || aws ec2 delete-security-group --group-id "$sg" >/dev/null
  aws cloudwatch delete-alarms --alarm-names "$NAME-cpu-high" "$NAME-vm-status" "$NAME-memory-high"
  aws s3 rb "s3://$(bucket)" --force
  aws ec2 delete-key-pair --key-name "$NAME" >/dev/null
  aws iam remove-role-from-instance-profile --instance-profile-name "$NAME-ec2" --role-name "$NAME-ec2"
  aws iam delete-instance-profile --instance-profile-name "$NAME-ec2"
  aws iam delete-role-policy --role-name "$NAME-ec2" --policy-name menus-bucket
  aws iam detach-role-policy --role-name "$NAME-ec2" --policy-arn arn:aws:iam::aws:policy/CloudWatchAgentServerPolicy
  aws iam delete-role --role-name "$NAME-ec2"
}

case "${1:-}" in
  check|infra|app|https|status|ssh|stop|start|destroy)
    [[ $(account) == "$EXPECTED_ACCOUNT" ]] || die "signed in to the wrong AWS account (expected $EXPECTED_ACCOUNT)" ;;
esac
case "${1:-}" in
  check|infra|app|https|status|ssh|stop|start|destroy)
    if [[ $1 == ssh ]]; then shift; ssh_ "$@"; else "$@"; fi ;;
  *) sed -n '2,3p' "$0"; exit 1 ;;
esac
