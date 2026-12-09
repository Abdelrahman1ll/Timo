export default {
  title: 'Removal protection',
  subtitle: 'Only Android Device Owner enrollment can enforce app removal protection.',
  notProtected: 'Android is not currently blocking Timo from being uninstalled. This requires fully managed Device Owner enrollment; an in-app password or ordinary administrator permission cannot provide it.',
  deviceOwnerProtected: 'Android Device Owner is blocking Timo from being uninstalled. Only your parent can authorize removal from their account.',
  signedOut: 'Sign in with the child’s account first.',
  signIn: 'Sign in',
  notChild: 'This is for a child’s phone.',
  close: 'Close',
  native: {
    explain: 'Basic administrator access is not uninstall protection. Fully managed Device Owner enrollment is required to block removal.',
    warning: 'This basic administrator access can be turned off and does not prevent app removal.',
  },
};
