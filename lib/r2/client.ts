import { S3Client } from "@aws-sdk/client-s3";

const accountId = process.env.R2_ACCOUNT_ID;
const accessKeyId = process.env.R2_ACCESS_KEY_ID;
const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;

export const R2_BUCKET = process.env.R2_BUCKET_NAME;

export const isR2Configured = !!(
  accountId &&
  accessKeyId &&
  secretAccessKey &&
  R2_BUCKET
);

export const r2Client = new S3Client({
  region: "auto",
  endpoint: accountId ? `https://${accountId}.r2.cloudflarestorage.com` : undefined,
  credentials: isR2Configured
    ? {
        accessKeyId: accessKeyId!,
        secretAccessKey: secretAccessKey!,
      }
    : undefined,
});
