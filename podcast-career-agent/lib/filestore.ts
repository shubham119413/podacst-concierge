import { atxpClient, ATXPAccount } from '@atxp/client';

let clientPromise: Promise<any> | null = null;

async function getClient() {
  if (!clientPromise) {
    const server = process.env.FILESTORE_MCP_SERVER || 'https://filestore.mcp.atxp.ai/';
    const conn = process.env.ATXP_CONNECTION;
    if (!conn) throw new Error('ATXP_CONNECTION is required for Filestore');
    clientPromise = atxpClient({ mcpServer: server, account: new ATXPAccount(conn) });
  }
  return clientPromise;
}

function toBase64(input: string | Buffer) {
  return Buffer.isBuffer(input) ? input.toString('base64') : Buffer.from(input, 'utf-8').toString('base64');
}

export async function filestoreWriteNode({ content, contentType = 'application/octet-stream', fileExtension = '', makePublic = false }:{ content: string|Buffer, contentType?: string, fileExtension?: string, makePublic?: boolean }) {
  const c = await getClient();
  const res = await c.callTool({ name: 'filestore_write', arguments: { base64Content: toBase64(content), contentType, fileExtension: fileExtension.replace(/^\./,''), makePublic } });
  const json = JSON.parse(res.content[0].text);
  if (json.status !== 'success') throw new Error('filestore_write failed');
  return json as { status: string, filename: string, url?: string };
}

export async function filestoreReadNode(filename: string) {
  const c = await getClient();
  const res = await c.callTool({ name: 'filestore_read', arguments: { filename } });
  const json = JSON.parse(res.content[0].text);
  if (json.status !== 'success') throw new Error('filestore_read failed');
  const buf = Buffer.from(json.base64Content || '', 'base64');
  return buf.toString('utf-8');
}

export async function filestoreDeleteNode(filename: string) {
  const c = await getClient();
  const res = await c.callTool({ name: 'filestore_delete', arguments: { filename } });
  const json = JSON.parse(res.content[0].text);
  if (json.status !== 'success') throw new Error('filestore_delete failed');
  return json;
}
