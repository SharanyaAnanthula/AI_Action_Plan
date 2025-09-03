

const { SQSClient, SendMessageCommand, ReceiveMessageCommand } = require('@aws-sdk/client-sqs');
require('dotenv').config();

const sqs = new SQSClient({
  region: process.env.AWS_REGION,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY
  }
});

const QUEUE_URL = process.env.SQS_QUEUE_URL;

const sendEmailToSQS = async (email, subject, body) => {
  const command = new SendMessageCommand({
    MessageBody: JSON.stringify({ email, subject, body }),
    QueueUrl: QUEUE_URL
  });

  try {
    const response = await sqs.send(command);
    console.log('Message sent to SQS:', {
      MessageId: response.MessageId,
      email,
      subject,
      QueueUrl: QUEUE_URL
    });
    return response;
  } catch (error) {
    console.error('Error sending to SQS:', error);
    throw error;
  }
};



module.exports = {
  sendEmailToSQS,

};