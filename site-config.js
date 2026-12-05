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

  // Leave empty on purpose: the join link is sent by email, never published here.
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
    date: "Friday, January 29, 2027",   // e.g. "Thursday, February 11, 2027"
    time: "1:30 p.m. Eastern",        // e.g. "12:00 p.m. Eastern"
    topic: "The workload attached to AI Faculty Fellowships, and what the survey says about it.",       // e.g. "What did your college ask you to do first?"
    description: "Our first call. Come with a question you are tired of carrying by yourself. The link goes out by email before the call."  // one or two sentences
  },

  // One line shown in the footer of every page. Edit it here and it changes site-wide.
  credit: "Created and run by Susan Ray, susaneveray@gmail.com. Built with Claude.",

  // Past newsletter issues, newest first:
  // { title: "February 2027", date: "Feb 3, 2027", url: "https://..." }
  issues: [
    { title: "Issue 1: What the job actually is", date: "January 2027", url: "issue-01.html" }
  ]
};
