/*
  The settings that change. The poll's times and the survey page are set in the build files, not here.
*/
window.SITE = {
  // Web3Forms turns each form into an email (free, 250 messages a month). The access key is
  // meant to be public: it can only send mail to the address behind it, which never appears here.
  web3formsKey: "",

  // Discussion board (Firebase). While apiKey is empty the board shows "opens soon".
  firebase: { apiKey: "", authDomain: "", projectId: "", appId: "" },
  adminEmail: "",
  joinNotifyUrl: ""
};
