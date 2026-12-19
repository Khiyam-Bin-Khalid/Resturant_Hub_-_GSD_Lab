---
name: deploy-aws
description: Deploy, redeploy, check, stop, start or remove the Restaurant HUB project on AWS (EC2, S3, IAM role, CloudWatch). Use when the user asks to deploy this project, push an update to the live server, get the public URL, check its health, or save AWS credits.
---

# Deploy Restaurant HUB to AWS

Everything goes through `deploy/aws.sh` (default region `ap-southeast-2`). Run it from the project root.

1. **Sign in.** Run `aws sts get-caller-identity`. If it fails, the user runs `! aws login --region ap-southeast-2`
   and approves it in their browser. Never ask for, type or store their AWS or Google password.
2. **Check.** `deploy/aws.sh check` shows the account, credits, existing servers and free-tier instance types.
   Tell the user the account and estimated cost before creating anything new.
3. **Create resources.** `deploy/aws.sh infra`. Safe to re-run. Set `INSTANCE_TYPE` if `t3.micro` is not eligible.
4. **Deploy or update the app.** `deploy/aws.sh app`, in the background: first boot and building are slow.
5. **Verify.** `deploy/aws.sh status`. Both `database` and `storage` must be `ok`. Then test sign-in, a menu
   upload, its S3 image URL and `/display/REST001` before giving out the link.
6. **HTTPS (optional).** `deploy/aws.sh https --agree-tos`, only after the user accepts the Let's Encrypt terms.
   The hostname contains the IP, so after a stop/start HTTPS must be set up again.

Other commands: `stop` (the disk still costs a little), `start` (the public IP may change) and
`destroy --yes-delete-everything`, which permanently deletes the server and all menu images. Always confirm
with the user before `destroy`.

## Good to know
- Secrets come from `server/.env` and are copied to the server only. Never print or commit them.
- The live site uses its own databases (`restaurant_hub_aws_*`), separate from local development.
- Database failing: the user must add the server's IP in MongoDB Atlas → Network Access.
- Menu images (`restaurant-hub/menus/*`) are publicly readable because displays load them directly from S3.
- SSH is limited to the current public IP; `app` updates that rule when the IP changes. Key: `~/.ssh/restaurant-hub-aws`.
