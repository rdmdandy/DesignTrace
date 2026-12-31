# Your own Google client (route A, once)

DesignTrace writes to Google Sheets through Google's API. Google only lets an
app do that if the app has an identity, called an OAuth client. DesignTrace
does not ship one. You create your own, which means:

- no outside company or shared app sits between you and your data
- your IT team can see and control exactly what was created
- one client can be shared by a whole team or company

This takes about 10 minutes and is done once. The app screen links to each
screen. Google renames these screens from time to time, so the wording below
may differ slightly from what you see.

## Steps

1. **Create a project.** Open <https://console.cloud.google.com/projectcreate>,
   give it any name (for example "DesignTrace"), and create it. Make sure it is
   selected at the top of the page for the next steps.
2. **Enable the Google Sheets API.** Open
   <https://console.cloud.google.com/apis/library/sheets.googleapis.com> and
   press Enable.
3. **Describe the app.** Open <https://console.cloud.google.com/auth/overview>
   (Google Auth Platform, formerly "OAuth consent screen") and press Get
   started. Enter an app name and your email address.
   - **External** works with any Google account, including a personal Gmail.
     Then, under [Audience](https://console.cloud.google.com/auth/audience),
     press **Publish app**. While an External app is left in "Testing", Google
     signs you out again after 7 days.
   - **Internal** only lets in accounts of the company that owns the project.
     Choose it when everyone signs in with a company account. A personal Gmail
     is refused.
4. **Create the client.** Open <https://console.cloud.google.com/auth/clients>,
   press Create client, choose the type **Desktop app**, and create it.
5. **Download the JSON.** Press the download button next to the new client.
   Open the file in a text editor, copy everything, and paste it into step 1 of
   the DesignTrace screen. It starts with `{"installed":{"client_id":`.

## What you will see when you sign in

Step 2 of the DesignTrace screen sends you to Google. Google shows the app name you
chose and one permission:

> See, edit, create, and delete only the specific Google Drive files you use
> with this app

That is the `drive.file` permission. DesignTrace can create new sheets and edit
the sheets it created. It cannot list, open or change any other file.

On a personal Gmail account Google may first show "Google hasn't verified this
app". That is expected: the app is your own. Choose Advanced, then continue.

## Sharing one client across a team

Create the client once (Internal, in the company's Google Cloud). Give
colleagues the downloaded JSON file through your normal internal channel. Each
person pastes it into step 1 and signs in with their own Google account, so
each person's sheets stay their own.

The JSON contains a "client secret". For a Desktop app Google does not treat
this as confidential, but it identifies your company's app, so keep it inside
the company.

## Where things are stored

Everything is in the folder `~/.designtrace` on your computer (set the
`DESIGNTRACE_HOME` environment variable to use another folder):

| File | Holds |
|---|---|
| `google-client.json` | The client you pasted |
| `credentials.json` | Your Google sign-in and your Figma token, readable only by your user account |
| `config.json` | Which Figma file goes to which sheet. No secrets. |

To disconnect: delete that folder, and remove the app at
<https://myaccount.google.com/permissions>.

## If something goes wrong

| Message | What to do |
|---|---|
| "This is not a Google OAuth client file" | Paste the whole downloaded file, from `{` to `}`. It must be a Desktop app client. |
| "DesignTrace can only be used within its organisation" or "Error 403: org_internal" | The app is Internal and you chose an account outside that company. Open [Audience](https://console.cloud.google.com/auth/audience), press **Make external**, choose In production (or press Publish app), and sign in again. The JSON stays the same. Or sign in with your company account. |
| Google shows "Access blocked" or "Error 403: access_denied" | The app is External and still in Testing, and your account is not a test user. Press Publish app (step 3). |
| "Your Google sign-in has expired or was removed" | In DesignTrace choose **sign in again** (under Settings) and sign in. If this happens every week, the app is still in Testing. |
| "Google Sheets API has not been used in project…" | Step 2 was skipped, or done in a different project. |
| "Google cannot find this sheet" | The sheet was deleted. Remove its entry from `config.json` and add the Figma file again. |
