export function limitMessage(language: string, name: string) {
  return language === 'ar'
    ? { title: `انتهى وقت الهاتف عند ${name}`, body: 'استهلك كل الوقت المحدد له اليوم.' }
    : { title: `${name} is out of phone time`, body: 'All of today’s allowed time has been used.' };
}
