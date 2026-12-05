/** Text of the notification a parent gets when a child asks to connect, in their language. */
export function requestMessage(language: string | undefined, childName: string) {
  return language === 'ar'
    ? { title: 'طلب اتصال جديد', body: `${childName} يطلب الانضمام إلى عائلتك` }
    : { title: 'New connection request', body: `${childName} wants to join your family` };
}
