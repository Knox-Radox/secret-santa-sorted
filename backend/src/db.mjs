import { DynamoDBClient, CreateTableCommand } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, GetCommand, PutCommand, DeleteCommand, QueryCommand } from '@aws-sdk/lib-dynamodb';

const TableName = process.env.TABLE_NAME || 'SecretSanta';
const endpoint = process.env.DDB_ENDPOINT;

const client = new DynamoDBClient(
  endpoint
    ? { endpoint, region: 'ap-south-1', credentials: { accessKeyId: 'local', secretAccessKey: 'local' } }
    : {},
);
const doc = DynamoDBDocumentClient.from(client, { marshallOptions: { removeUndefinedValues: true } });

let ready;
export function ensureTable() {
  if (!endpoint) return Promise.resolve();
  ready ??= client
    .send(new CreateTableCommand({
      TableName,
      BillingMode: 'PAY_PER_REQUEST',
      AttributeDefinitions: [{ AttributeName: 'PK', AttributeType: 'S' }, { AttributeName: 'SK', AttributeType: 'S' }],
      KeySchema: [{ AttributeName: 'PK', KeyType: 'HASH' }, { AttributeName: 'SK', KeyType: 'RANGE' }],
    }))
    .catch((error) => {
      if (error.name !== 'ResourceInUseException') {
        ready = undefined;
        throw error;
      }
    });
  return ready;
}

export const get = async (PK, SK) => (await doc.send(new GetCommand({ TableName, Key: { PK, SK } }))).Item;
export const put = (Item) => doc.send(new PutCommand({ TableName, Item }));
export const del = (PK, SK) => doc.send(new DeleteCommand({ TableName, Key: { PK, SK } }));
export const query = async (PK) =>
  (await doc.send(new QueryCommand({
    TableName,
    KeyConditionExpression: 'PK = :pk',
    ExpressionAttributeValues: { ':pk': PK },
    ConsistentRead: true,
  }))).Items;
