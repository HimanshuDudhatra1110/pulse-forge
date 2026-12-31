// Asks the browser to offer saving the sign-in. A form sent with fetch is not
// always noticed. Only Chrome and Edge have this; others use their own checks.
type CredentialClass = new (data: { id: string; password: string }) => Credential;

export const offerToSavePassword = (email: string, password: string) => {
  const PasswordCredential = (window as { PasswordCredential?: CredentialClass })
    .PasswordCredential;
  if (!PasswordCredential) return;

  // Saving is a convenience: a refusal changes nothing.
  navigator.credentials
    .store(new PasswordCredential({ id: email, password }))
    .catch(() => {});
};
