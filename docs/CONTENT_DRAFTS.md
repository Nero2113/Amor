# Amor — Content Drafts (for your approval)

> Everything here is a **draft by Claude**. Edit freely. Strike out what you don't want and add your own. Nothing here is built until you approve it in the phase where it's used.

## 1. Lagos areas (Phase 2)
Ajah · Apapa · Festac · Gbagada · Ikeja · Ikeja GRA · Ikorodu · Ikoyi · Ilupeju · Isolo · Lekki Phase 1 · Lekki (Chevron–Ajah) · Magodo · Maryland · Ogba · Ojodu-Berger · Ojota · Oshodi · Surulere · Victoria Island · Yaba · Mainland (other) · Island (other)

## 2. Profile prompts (Phase 2): users answer 3

**Refreshed 2026-12-21 (tester feedback: "way better and more unique").** The list below replaced the original 19 general prompts (`20261221000002_new_prompts.sql`). Old prompts are retired, not deleted: anyone who answered one keeps it. The three "My perfect {city} Saturday" prompts stay.

1. My toxic trait is…
2. The hill I will die on…
3. My most controversial food opinion…
4. Unpopular opinion: …
5. You should not go out with me if…
6. We'll get along if you…
7. I'll fall for you if…
8. Dating me is like…
9. Green flag I didn't know I needed…
10. Ask me about the time I…
11. Plot twist: I'm secretly…
12. Something I think about way too often…
13. Two truths and a lie, guess the lie:
14. I'm irrationally competitive about…
15. The way to win my mum over…
16. The aunty question I'm tired of answering…
17. My best "NEPA took light" moment…
18. If we're stuck in traffic together, I'll…
19. My go-to karaoke song (no judging)…
20. The song on repeat this week…
21. The show I've rewatched way too many times…
22. The dish I can actually cook…
23. Best suya spot, fight me:
24. A small thing that makes my whole day…
25. The biggest risk I took that paid off…
26. Best advice my parents gave me…
27. What I'd do with ₦10 million and a free weekend…
28. Teach me something, I'll teach you…
29. First round is on me if you…
30. Our first date, but make it a movie scene:
31. Looking for my partner in crime for…
32. Let's argue about…

*Original list (retired):*

1. My perfect Lagos Saturday looks like…
2. The way to my heart is…
3. Jollof, fried rice or ofada? Defend your answer.
4. I'm looking for someone who…
5. A green flag I look for…
6. A red flag for me is…
7. My love language is…
8. The most spontaneous thing I've done…
9. I'll know it's going well when…
10. My friends would describe me as…
11. On Sunday you'll find me…
12. The song I'd play on our road trip…
13. I'm weirdly good at…
14. My ideal first date is…
15. Something I'm working on…
16. Owambe or quiet night in?
17. The last thing that made me laugh out loud…
18. A dream I haven't given up on…
19. I geek out about…
20. Two truths and a lie…

## 3. Values questions → compatibility % (Phase 5)
**In use (Phase 5):** as written below, in onboarding and Profile. Still needs the owner's approval of the wording and weights; rewording is a copy change.

Each question has a **weight** (total 100). The **fit table** says how well two answers go together (1 = perfect, 0.5 = workable, 0 = clash). Any question can be marked **dealbreaker**: then a fit of 0 hides the pair from each other.

### Q1 Faith (weight 25): "How important is shared faith to you?"
Answers: **A** Christian, faith is central · **B** Muslim, faith is central · **C** Religious but flexible · **D** Spiritual / Traditional · **E** Not religious

| | A | B | C | D | E |
|---|---|---|---|---|---|
| A | 1 | 0 | 0.5 | 0 | 0 |
| B | 0 | 1 | 0.5 | 0 | 0 |
| C | 0.5 | 0.5 | 1 | 0.5 | 0.5 |
| D | 0 | 0 | 0.5 | 1 | 0.5 |
| E | 0 | 0 | 0.5 | 0.5 | 1 |

### Q2 Kids (weight 25): "Do you want children?"
**A** Yes, definitely · **B** Maybe / open · **C** No · **D** I have kids and want more · **E** I have kids, don't want more
Fit: same answer = 1. B with anything = 0.5. A–C, A–E, D–C, D–E = 0. A–D, C–E = 1.

### Q3 Relocation (weight 15): "Would you relocate (japa) or move cities for the right person or opportunity?"
**A** Planning to japa · **B** Open to moving · **C** Staying in Nigeria · **D** Staying in my city
Fit: same = 1. B with anything = 0.5. A–C, A–D = 0. C–D = 0.5.

### Q4 Career (weight 15): "How do you see work and family balance?"
**A** Both partners build careers · **B** One focuses on home when kids come · **C** Flexible, we decide together
Fit: same = 1. C with anything = 0.5. A–B = 0.

### Q5 Family (weight 20): "How involved should extended family be in our relationship?"
**A** Very, family approval matters · **B** Involved but we decide · **C** Mostly private between us
Fit: same = 1. A–B, B–C = 0.5. A–C = 0.

### Worked example
Ada: Faith C, Kids A, Relocation B, Career A, Family B. Tunde: Faith A, Kids A, Relocation C, Career C, Family A.
- Faith 25×0.5 = 12.5 · Kids 25×1 = 25 · Relocation 15×0.5 = 7.5 · Career 15×0.5 = 7.5 · Family 20×0.5 = 10
- Total 62.5 / 100 → **63% compatible**. No zeros, so no dealbreaker applies.

## 4. My Type traits (Phase 5)
**In use (Phase 5):** the lists below, except "interests", which uses the Loves list. Build is private.
- **Height:** under 160cm · 160–170 · 170–180 · 180–190 · 190+
- **Build:** slim · athletic · average · curvy · big & beautiful
- **Style:** corporate · casual · Afro/native wear lover · streetwear · church/mosque fine
- **Personality (pick up to 3):** calm · outgoing · ambitious · funny · romantic · homebody · adventurous · intellectual · spiritual · family-oriented
- **Interests (pick up to 5):** football · Afrobeats & concerts · cooking · tech · fitness · travel · reading · Nollywood & movies · fashion · church/mosque activities · business/hustle · gaming · art

## 5. Chat question cards & games (Phase 5)
**In use (Phase 5):** the 14 prompts below (not the Friday themes, which come with date night in Phase 6), worded as standalone questions in `src/content/app.json` → `chats.games`.
**Jollof debate:** Nigerian or Ghanaian jollof, and what's the secret ingredient? · Party jollof vs home jollof?
**Love language:** Which do you need most: words, time, gifts, help, or touch? · How did you know your love language?
**Would you rather:** Live on the Island with traffic or the Mainland with peace? · Suya date or fine dining? · Owambe every weekend or never again? · Detty December in Lagos or a quiet trip abroad?
**Quick-fire:** Best Nigerian snack? · Most played song this month? · Early bird or night crawler?
**Deeper:** What does a good relationship look like to you? · What's something your parents got right about love?
**Two truths and a lie:** take turns.
**Date-night themes (Fridays):** "Throwback Friday" (90s/00s Naija music) · "Foodie Friday" · "Dream holiday".

### Date-night prompts (Phase 6B, **needs your approval**; in `src/content/app.json` → `dates.night.themes`)
**Throwback Friday:** Which 90s or 00s Naija song takes you straight back? · 2Face or D'banj: who had the bigger 2000s hit? · What's the first Naija album you owned? · Which old-school jam would you request at a party tonight? · Plantashun Boiz, P-Square or Styl-Plus: pick one and defend it.
**Foodie Friday:** What's your go-to Friday night food in Lagos? · Suya, shawarma or boli: what's winning tonight? · What dish could you eat every day for a week? · Best amala spot you know? No gatekeeping. · If we cooked together, what are we making?
**Dream holiday:** One trip anywhere, all paid. Where are you going? · Beach in Zanzibar or hills in Obudu? · What's the best trip you've ever taken? · Window or aisle, and why? · Which Nigerian city would you show a visitor first?
**Banner:** "It's date night: about {n} people in Lagos are swiping now." (under 20: "It's date night in Lagos.") · **Push at 7pm:** see `push.dateNight`.

## 6. Money / off-app warning patterns (Phase 4, English)
Triggers a safety tip for the **recipient**:
- Naira amounts: `₦\d+`, `N\d+k`, `\d+k` near *send/transfer/borrow/lend/need*
- "account number", "acct no", "bank details", "send to my account", bank names (GTB, Access, Opay, Palmpay, Kuda, Moniepoint, UBA, First Bank, Zenith…)
- "gift card", "itunes", "steam card", "airtime", "recharge card"
- crypto: "bitcoin", "usdt", "wallet address"
- "investment", "double your money", "forex"
- off-app: "whatsapp", "telegram", "snap", "my number is", phone-number patterns (`0[789][01]\d{8}`, `+234…`)

Safety tip text: *"Heads up: Amor members never need to send money to someone they haven't met. If anyone asks for money, bank details or gift cards, please report them."*

## 7. Suggested opener templates (Phase 4, in use; wording in `src/content/app.json` → `chats.openers`)
- "You said '{prompt_answer_short}' for *{prompt}*. Tell me more!"
- "{prompt}: I'd have said ___. How did you pick yours?"
- "Okay, your answer to *{prompt}* has me curious…"
- (if voice intro) "Loved your voice intro! What's the story behind it?"
- (if same area) "Another {area} person! Favourite spot around there?"

## Lagos neighbourhoods (Phase 3, behind the scenes; for a quick look)

Used to show people close to you more often and to say "Yaba · ~25 min away" on cards. Centre points are approximate; nobody's real location is stored.

- **Island (18):** Lagos Island, Obalende, Ikoyi, Victoria Island, Eko Atlantic, Oniru, Lekki Phase 1, Ikate, Agungi, Osapa London, Lekki (Chevron–Ajah), VGC, Ajah, Badore, Sangotedo, Awoyaya, Ibeju-Lekki, Island (other).
- **Mainland (39):** Yaba, Akoka, Ebute Metta, Surulere, Mushin, Bariga, Shomolu, Palmgrove, Gbagada, Anthony Village, Ilupeju, Maryland, Ogudu, Ojota, Ketu, Mile 12, Magodo, Ikeja, Ikeja GRA, Ojodu-Berger, Omole, Ogba, Agege, Iju-Ishaga, Oshodi, Isolo, Ejigbo, Ikotun, Egbeda, Idimu, Ipaja, Festac, Amuwo-Odofin, Satellite Town, Ojo, Apapa, Ajegunle, Ikorodu, Mainland (other).


## Loves and can't stand (full profile view, 2026-11-30)

**Refreshed 2026-12-21 (tester feedback):** the live list is now in `supabase/migrations/20261221000003_fresh_tastes.sql` (78 items, each marked love, hate or both; also `src/lib/tastes/sample.ts`). The list below is the original.

One list for both. Members pick 3-5 loves and up to 5 can't-stands. The id never changes, so
labels can be reworded any time; retiring an item removes it from members' picks.

| | Label | id |
|---|---|---|
| 🍛 | Jollof | `jollof` |
| 🍢 | Suya | `suya` |
| 🎉 | Owambe | `owambe` |
| 🎶 | Afrobeats | `afrobeats` |
| 🪘 | Amapiano | `amapiano` |
| 🏖️ | Beach days | `beach-days` |
| 🪩 | Clubbing | `clubbing` |
| 🎤 | Karaoke | `karaoke` |
| ⛪ | Church | `church` |
| 🕌 | Mosque | `mosque` |
| ⚽ | Football | `football` |
| 🎬 | Nollywood | `nollywood` |
| 🏋️ | Gym | `gym` |
| 📚 | Books | `books` |
| ✈️ | Travel | `travel` |
| 🍳 | Cooking | `cooking` |
| 🎮 | Gaming | `gaming` |
| 👗 | Fashion | `fashion` |
| 🎨 | Art | `art` |
| 🎧 | Podcasts | `podcasts` |
| 💃 | Dancing | `dancing` |
| 🚗 | Road trips | `road-trips` |
| 🥞 | Brunch | `brunch` |
| 🍲 | Pepper soup | `pepper-soup` |
| 🥟 | Small chops | `small-chops` |
| 😂 | Comedy shows | `comedy-shows` |
| 🎷 | Live music | `live-music` |
| 💻 | Tech | `tech` |
| 🥾 | Hiking | `hiking` |
| 🌅 | Early mornings | `early-mornings` |
| 🌙 | Late nights | `late-nights` |
| 🐶 | Dogs | `dogs` |
| 🐱 | Cats | `cats` |
| 🚦 | Traffic | `traffic` |
| 🔊 | Loud music | `loud-music` |
| 🚬 | Smoking | `smoking` |
| ⏰ | Lateness | `lateness` |
| 📶 | Bad network | `bad-network` |
| 💡 | NEPA taking light | `nepa` |
| 🌶️ | Spicy food | `spicy-food` |


## Safety tips and report reasons (Phase 4, in use; `src/content/app.json` → `safety`)

- Money tip: "Safety tip: never send money to someone you haven't met. Amor will never ask you to pay a match."
- Off-app tip: "Safety tip: keep chatting on Amor until you've met. Moving to another app early is a common scam move."
- Report reasons: asking for money or a scam · harassment or bullying · sexual or explicit content · fake profile · might be under 18 (urgent) · threats, or I feel unsafe meeting them (urgent) · something else.

## Cities (Phase 7B, in use; `src/content/app.json` → `cities`, `settings.move`, `moderation.cities`, `moderation.moves`, `push.cityOpen`, `push.cityMove`)

- **Waiting card:** "Amor opens in {city} soon" · "{n} people waiting" · "We open a city once there are enough people for great matches. We'll send you a push the moment it's live. Meanwhile, make your profile shine." · "Polish my profile" · "Invite friends in {city}".
- **Opening push:** "Amor is open in {city}" · "Your first people are waiting. Come say hi." (people who typed the city: "Pick your area to start meeting people.")
- **Move city:** "Moved? Ask us to change your city. Your matches and chats stay with you." · decline reasons: "we couldn't confirm the move", "it's too soon after your last move", "something else. Contact support and we'll help."
- **City prompts:** "My perfect Abuja Saturday looks like…", "My perfect Port Harcourt Saturday looks like…" (the Lagos one stays for Lagos members).
- **Website:** "Lagos now, Abuja and Port Harcourt soon" (the hero's trust line).
- **Owner to confirm before each city opens:** the FCT and Rivers State emergency numbers for "Get help now" (not added until confirmed; members there see 112 meanwhile).
