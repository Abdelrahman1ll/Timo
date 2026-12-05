import { apnsRequest, fcmMessage } from './push.service';

const reminder = {
  title: 'Report',
  body: 'It is time',
  data: { type: 'TASK', key: 'task:r1:2026-06-10' },
  reminder: { tag: 'plan:task:r1:2026-06-10', channelId: 'alarms-s1v1', categoryId: 'timo.reminder', sound: true },
};

describe('push payloads', () => {
  it('sends Android reminders as data the app presents itself', () => {
    const message = fcmMessage(reminder);
    expect(message).not.toHaveProperty('notification');
    expect(message.data).toMatchObject({ title: 'Report', tag: 'plan:task:r1:2026-06-10', channelId: 'alarms-s1v1' });
    expect(JSON.parse((message.data as { body: string }).body)).toEqual(reminder.data);
  });

  it('sends iOS reminders as visible alerts that replace the local one', () => {
    const { headers, payload } = apnsRequest(reminder, 0);
    expect(headers).toMatchObject({ 'apns-push-type': 'alert', 'apns-collapse-id': 'plan:task:r1:2026-06-10', 'apns-expiration': '3600' });
    expect(JSON.parse(payload).aps).toMatchObject({ alert: { title: 'Report' }, sound: 'default', category: 'timo.reminder' });
  });

  it('keeps sync messages silent', () => {
    const silent = { data: { type: 'SYNC' } };
    expect(fcmMessage(silent)).not.toHaveProperty('notification');
    expect(apnsRequest(silent).headers['apns-push-type']).toBe('background');
  });
});
