import dotenv from 'dotenv';
dotenv.config();

let client = null;

async function getClient() {
  if (client) return client;
  const { atxpClient, ATXPAccount } = await import('@atxp/client');
  const server = process.env.FILESTORE_MCP_SERVER || 'https://filestore.mcp.atxp.ai/';
  const conn = process.env.ATXP_CONNECTION;
  if (!conn) throw new Error('ATXP_CONNECTION is required for Filestore');
  client = await atxpClient({ mcpServer: server, account: new ATXPAccount(conn) });
  return client;
}

function encodeBase64(input) {
  return Buffer.from(typeof input === 'string' ? input : Buffer.from(input)).toString('base64');
}

export async function filestoreWrite({ content, contentType = 'application/octet-stream', fileExtension = '', makePublic = false }) {
  const c = await getClient();
  const result = await c.callTool({
    name: 'filestore_write',
    arguments: {
      base64Content: encodeBase64(content),
      contentType,
      fileExtension: fileExtension.replace(/^\./, ''),
      makePublic
    }
  });
  const json = JSON.parse(result.content[0].text);
  if (json.status !== 'success') throw new Error('filestore_write failed');
  return json; // { status, filename, url }
}

export async function filestoreRead(filename) {
  const c = await getClient();
  const result = await c.callTool({ name: 'filestore_read', arguments: { filename } });
  const json = JSON.parse(result.content[0].text);
  if (json.status !== 'success') throw new Error('filestore_read failed');
  const buf = Buffer.from(json.base64Content || '', 'base64');
  return buf.toString('utf-8');
}

export async function filestoreDelete(filename) {
  const c = await getClient();
  const result = await c.callTool({ name: 'filestore_delete', arguments: { filename } });
  const json = JSON.parse(result.content[0].text);
  if (json.status !== 'success') throw new Error('filestore_delete failed');
  return json;
}

export default { filestoreWrite, filestoreRead, filestoreDelete };
