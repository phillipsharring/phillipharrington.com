#!/bin/bash
#
# One-time setup for the weather image (docs/weather-plan.md): an IAM role, the
# Lambda, and a schedule that runs it every 10 minutes. Safe to run again: each
# step skips what already exists. Code updates after this: make deploy-weather.
#
# Runs as ops-admin, so it needs a live MFA session first:
#   aws sts get-caller-identity --profile ops
#
# NWS asks automated clients to identify themselves in the User-Agent. Set
# WEATHER_USER_AGENT to whatever you want them to see (a site URL works);
# the default names no one.

set -euo pipefail

export AWS_PROFILE=ops
REGION="us-east-1"
FUNCTION="phillipharrington-weather"
ROLE="phillipharrington-weather-lambda"
RULE="phillipharrington-weather-every-10-minutes"
BUCKET="phillipharrington.com"
STATION="KJNX"
USER_AGENT="${WEATHER_USER_AGENT:-personal-site-weather}"
HERE="$(cd "$(dirname "$0")/.." && pwd)"

ACCOUNT=$(aws sts get-caller-identity --query Account --output text)
echo "Account: $ACCOUNT   Region: $REGION"

echo "→ Role $ROLE..."
if ! aws iam get-role --role-name "$ROLE" >/dev/null 2>&1; then
    aws iam create-role --role-name "$ROLE" --assume-role-policy-document '{
        "Version": "2012-10-17",
        "Statement": [{ "Effect": "Allow", "Principal": { "Service": "lambda.amazonaws.com" }, "Action": "sts:AssumeRole" }]
    }' >/dev/null
    aws iam attach-role-policy --role-name "$ROLE" \
        --policy-arn arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole
    echo "  created (waiting for IAM to catch up...)"
    sleep 12
else
    echo "  exists"
fi
aws iam put-role-policy --role-name "$ROLE" --policy-name weather \
    --policy-document "file://$HERE/deploy/iam/weather-lambda-policy.json"

echo "→ Function $FUNCTION..."
ZIP="$(mktemp -d)/weather.zip"
"$HERE/deploy/weather-zip.sh" "$ZIP"
ENVVARS="Variables={BUCKET=$BUCKET,STATION=$STATION,USER_AGENT=$USER_AGENT}"
if ! aws lambda get-function --function-name "$FUNCTION" --region "$REGION" >/dev/null 2>&1; then
    aws lambda create-function --function-name "$FUNCTION" --region "$REGION" \
        --runtime nodejs26.x --handler index.handler --timeout 30 --memory-size 512 \
        --role "arn:aws:iam::$ACCOUNT:role/$ROLE" --zip-file "fileb://$ZIP" \
        --environment "$ENVVARS" --query FunctionArn --output text
    aws lambda wait function-active-v2 --function-name "$FUNCTION" --region "$REGION"
else
    echo "  exists; updating code and settings"
    aws lambda update-function-code --function-name "$FUNCTION" --region "$REGION" \
        --zip-file "fileb://$ZIP" --query LastUpdateStatus --output text
    aws lambda wait function-updated-v2 --function-name "$FUNCTION" --region "$REGION"
    aws lambda update-function-configuration --function-name "$FUNCTION" --region "$REGION" \
        --environment "$ENVVARS" --timeout 30 --memory-size 512 --query LastUpdateStatus --output text
fi
FUNCTION_ARN="arn:aws:lambda:$REGION:$ACCOUNT:function:$FUNCTION"

echo "→ Schedule $RULE (every 10 minutes)..."
RULE_ARN=$(aws events put-rule --name "$RULE" --region "$REGION" \
    --schedule-expression 'rate(10 minutes)' --query RuleArn --output text)
aws lambda add-permission --function-name "$FUNCTION" --region "$REGION" \
    --statement-id weather-schedule --action lambda:InvokeFunction \
    --principal events.amazonaws.com --source-arn "$RULE_ARN" >/dev/null 2>&1 \
    || echo "  invoke permission already there"
aws events put-targets --rule "$RULE" --region "$REGION" \
    --targets "Id=weather,Arn=$FUNCTION_ARN" --query FailedEntryCount --output text

echo
echo "Done. Next: make deploy (uploads public/img/weather/*), then make weather-now."
