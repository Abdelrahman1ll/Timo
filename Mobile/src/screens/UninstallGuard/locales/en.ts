export default {
  title: 'Parent password needed',
  subtitle: 'To remove Timo from this phone, a parent has to type their Timo password.',
  password: 'Parent’s password',
  unlock: 'Unlock',
  forgot: 'Forgot the password?',
  unlocked: 'Unlocked for {{minutes}} minutes. You can remove Timo now.',
  signedOut: 'Sign in with the child’s account first, then ask a parent for the password.',
  signIn: 'Sign in',
  notChild: 'This is for a child’s phone.',
  close: 'Close',
  errors: {
    empty: 'Type the parent’s password.',
    wrong: 'That isn’t the parent’s password.',
    tooMany: 'Too many tries. Wait a minute and try again.',
    network: 'Can’t reach the server. Check your connection and try again.',
    generic: 'That didn’t work. Try again.',
  },
  // Shown by Android over the system screens that could remove the app.
  native: {
    title: 'Parent password needed',
    body: 'Removing Timo needs your parent’s Timo password.',
    enter: 'Enter the password',
    home: 'Go home',
    explain: 'Timo asks for this so the app can’t be removed without your parent’s password.',
    warning: 'Switching this off lets Timo be removed. Your parent’s password is needed first.',
  },
};
