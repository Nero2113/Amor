# Tester fixes (first phone test, 2026-12-21) — design

Owner's list after signing up on the live app, with the owner's answers to the open questions.

1. **Consent links:** the onboarding consent items "Terms of use" and "Privacy policy and how Amor uses my data"
   become links that open the website pages in a new tab.
2. **Name card copy:** drop "Once you verify, it comes from your ID" (verification is off): "This is how you'll
   appear on Amor."
3. **Area search:** a search box on the area step (and pick-area page) that filters the chosen city's areas as you
   type; the list stays below for browsing.
4. **Short videos (owner: up to 2 clips, 15 s):** any photo slot except slot 1 can hold a clip of up to 15 seconds
   (mp4 or mov, up to 25 MB). Uploaded straight to private storage from the phone (the host's request size limit is
   too small for video), then checked on the server (real video, ≤15 s, ≤25 MB) and stripped of location and other
   metadata before it's shown. Plays muted and looping on profiles; tap for sound. At most 2 per profile;
   onboarding still needs 2 photos.
5. **Prompts:** a new set of livelier, more specific prompts (Nigerian, young, conversation-starting). Old prompts
   stop being offered; existing answers keep their prompt.
6. **Loves and can't stands:** a refreshed list of things young Nigerians actually like and dislike. Old ones
   retire the same way (existing picks stay valid until changed); spot-kind links kept for Plan a Date.
7. **Height (owner: exact):** About me takes an exact height on a slider from 4'6" to 7'0" in 1-inch steps (shown
   as 5'10"); My Type takes a min–max height slider. Existing band answers convert to the band's middle.
8. **After saving About me & My Type:** go back to where the member came from (Profile by default, Discover when
   opened from Discover).
9. **Age range (owner: soft preference):** the separate age filter on Discover goes; My Type gets an age-range
   slider. People in range come first and count towards "Your type"; others can still appear lower down. Existing
   filter ranges move into My Type.
10. **Login emails:** codes were handed to Brevo but never sent. Diagnose with a Brevo API key (owner adds it) and fix
    the sender setup; until then Claude can issue one-time codes for testers.

Non-goals: video editing or trimming in the app; sound by default; changing verification.
