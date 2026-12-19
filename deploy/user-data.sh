#!/bin/bash
# EC2 first-boot script (cloud-init): prepares Ubuntu 24.04 to run Restaurant HUB in Docker
# and ships CPU / memory / disk metrics + container logs to Amazon CloudWatch.
set -euxo pipefail
export DEBIAN_FRONTEND=noninteractive

# Ubuntu mirrors are sometimes mid-sync: retry instead of aborting the whole setup.
apt_update() {
  for _ in 1 2 3 4 5 6 7 8; do
    apt-get update -y -o APT::Update::Error-Mode=any && return 0
    rm -rf /var/lib/apt/lists/*; sleep 15
  done
  return 1
}

# 2 GB swap: a t3.micro has 1 GB RAM, enough to run the 7 containers but not to build them all.
if [ ! -f /swapfile ]; then
  fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
  echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

apt_update
apt-get install -y ca-certificates curl git unzip

# Docker Engine + Compose plugin (official repository)
install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
chmod a+r /etc/apt/keyrings/docker.asc
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "$VERSION_CODENAME") stable" > /etc/apt/sources.list.d/docker.list
apt_update
apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
usermod -aG docker ubuntu
systemctl enable --now docker

# Amazon CloudWatch agent: memory + disk + swap metrics (EC2 only reports CPU by default)
curl -fsSL -o /tmp/cwagent.deb https://s3.amazonaws.com/amazoncloudwatch-agent/ubuntu/amd64/latest/amazon-cloudwatch-agent.deb
dpkg -i /tmp/cwagent.deb
cat > /opt/aws/amazon-cloudwatch-agent/etc/amazon-cloudwatch-agent.json <<'CW'
{
  "agent": { "metrics_collection_interval": 60, "run_as_user": "root" },
  "metrics": {
    "namespace": "RestaurantHub",
    "append_dimensions": { "InstanceId": "${aws:InstanceId}" },
    "metrics_collected": {
      "mem":  { "measurement": ["mem_used_percent", "mem_used", "mem_available"] },
      "swap": { "measurement": ["swap_used_percent"] },
      "disk": { "measurement": ["used_percent"], "resources": ["/"] },
      "cpu":  { "measurement": ["cpu_usage_active"], "totalcpu": true }
    }
  },
  "logs": {
    "logs_collected": {
      "files": {
        "collect_list": [
          { "file_path": "/var/lib/docker/containers/*/*.log", "log_group_name": "/restaurant-hub/containers", "log_stream_name": "{instance_id}" }
        ]
      }
    }
  }
}
CW
/opt/aws/amazon-cloudwatch-agent/bin/amazon-cloudwatch-agent-ctl -a fetch-config -m ec2 -s \
  -c file:/opt/aws/amazon-cloudwatch-agent/etc/amazon-cloudwatch-agent.json

mkdir -p /opt/restaurant-hub && chown ubuntu:ubuntu /opt/restaurant-hub
touch /var/lib/cloud/instance/restaurant-hub-ready
