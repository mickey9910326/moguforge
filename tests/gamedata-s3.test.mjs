import { test } from 'node:test';
import assert from 'node:assert/strict';
import { signRequest, parseListXml } from '../tools/gamedata/s3.mjs';

// AWS SigV4 documentation example: GET /test.txt with a Range header.
test('signRequest reproduces the AWS documented GET example', () => {
  const headers = signRequest({
    method: 'GET',
    url: 'https://examplebucket.s3.amazonaws.com/test.txt',
    headers: { Range: 'bytes=0-9' },
    body: Buffer.alloc(0),
    keyId: 'AKIAIOSFODNN7EXAMPLE',
    secret: 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY',
    region: 'us-east-1',
    date: new Date('2013-05-24T00:00:00Z'),
  });
  assert.equal(headers['x-amz-content-sha256'], 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
  assert.equal(headers['x-amz-date'], '20130524T000000Z');
  assert.equal(headers.Authorization,
    'AWS4-HMAC-SHA256 Credential=AKIAIOSFODNN7EXAMPLE/20130524/us-east-1/s3/aws4_request,'
    + 'SignedHeaders=host;range;x-amz-content-sha256;x-amz-date,'
    + 'Signature=f0e8bdb87c964420e857bd35b5d6ed310bd44f0170aba48dd91039c6036bdb41');
});

test('signRequest is stable and defaults to region auto', () => {
  const args = { method: 'PUT', url: 'https://acc.r2.cloudflarestorage.com/mabires/a/b.png', headers: { 'Content-Type': 'image/png' },
    body: Buffer.from('x'), keyId: 'K', secret: 'S', date: new Date('2026-12-10T00:00:00Z') };
  const a = signRequest(args);
  assert.deepEqual(signRequest(args), a);
  assert.match(a.Authorization, /^AWS4-HMAC-SHA256 Credential=K\/20261210\/auto\/s3\/aws4_request,SignedHeaders=content-type;host;x-amz-content-sha256;x-amz-date,Signature=[0-9a-f]{64}$/);
});

test('parseListXml reads keys and the continuation token', () => {
  const xml = '<ListBucketResult><IsTruncated>true</IsTruncated><Contents><Key>a/1&amp;2.json</Key></Contents>'
    + '<Contents><Key>b.png</Key></Contents><NextContinuationToken>tok</NextContinuationToken></ListBucketResult>';
  assert.deepEqual(parseListXml(xml), { keys: ['a/1&2.json', 'b.png'], next: 'tok' });
  assert.deepEqual(parseListXml('<ListBucketResult><IsTruncated>false</IsTruncated></ListBucketResult>'), { keys: [], next: null });
});
