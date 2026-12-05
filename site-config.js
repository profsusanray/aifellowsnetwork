/*
  The only file you need to change month to month.
  Anything left empty ("") shows as "coming soon" on the site, so nothing breaks.
*/
window.SITE = {
  // Discussion board settings (README.md, step 3). Paste the Firebase "web app"
  // settings between the braces. While apiKey is empty the board shows "opens soon".
  firebase: {
    apiKey: "",
    authDomain: "",
    projectId: "",
    appId: ""
  },

  // The address that gets admin powers on the board (approve members, delete posts).
  adminEmail: "susaneveray@gmail.com",

  // Join requests are emailed to contactEmail through the free FormSubmit service.
  // Leave this empty to use that default.
  joinNotifyUrl: "",

  // MailerLite signup form address (see README.md, step 4)
  newsletterAction: "",

  // Zoom registration link for the next coffee chat
  zoomRegisterUrl: "",

  // Where questions and suggestions go
  contactEmail: "susaneveray@gmail.com",

  // Google Form for joining the coffee chats (name, college, email, availability).
  // Until this is filled in, the button opens an email to contactEmail instead.
  joinUrl: "",

  // Optional: a Google Form for resource suggestions (falls back to contactEmail)
  suggestUrl: "",

  // The next Coffee & Conversation. Leave date empty until one is scheduled.
  nextChat: {
    date: "First week of February 2027",   // e.g. "Thursday, February 11, 2027"
    time: "",        // e.g. "12:00 p.m. Eastern"
    topic: "",       // e.g. "What did your college ask you to do first?"
    description: "Our first call. The day and time will depend on when the people who sign up are free."  // one or two sentences
  },

  // Past newsletter issues, newest first:
  // { title: "February 2027", date: "Feb 3, 2027", url: "https://..." }
  issues: []
};
