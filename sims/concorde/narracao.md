# The Concorde in Lucas's runway clip (English, viral-clip explainer, ~35 s)

New format the user proposed on 2026-12-04: our stick host explains a clip that went viral. The clip is
Lucas's own footage (user confirmed he filmed it), posted on his page as "YOU NEVER KNOW WHAT YOU'LL SEE ON
A RUNWAY", about a million views in its first day, hundreds of comments from people who couldn't find
anything. In the first seconds, bottom right, a Concorde is parked beside the British Airways hangars at the
east end of Heathrow: G-BOAB "Alpha Bravo". Rules: no question, no call to comment, end on the payoff,
subtitle lower, nothing in the top ~18 %.

```
This clip got a million views in a day, and most people missed what's in it.
Look at the bottom right. That's a Concorde.
Britain and France built only twenty of them.
It flew at twice the speed of sound, from New York to London in about three and a half hours.
It cruised so high, at sixty thousand feet, that passengers could see the curve of the Earth.
After a deadly crash in 2000, the fleet was retired three years later.
But this one, Alpha Bravo, hasn't flown since August 2000.
It's been parked at the end of a Heathrow runway ever since.
```

## Facts and sources (checked 2026-12-04)

| Claim | Source |
|---|---|
| 20 Concordes built (6 prototype/pre-production/development + 14 production), a British–French project (BAC and Aérospatiale) | Wikipedia "Concorde aircraft histories", Britannica |
| Cruise about Mach 2.04; New York–London in about 3 h 30 min | Britannica, Flightradar24 blog |
| Cruising altitude up to about 60,000 ft, high enough for passengers to see the Earth's curvature | British Airways heritage, Britannica |
| Air France Flight 4590 crashed on 25 July 2000; British Airways ended service on 24 October 2003 (final flight 26 November 2003) | NPR, British Airways heritage |
| G-BOAB's last flight was a positioning flight JFK–Heathrow on 15 August 2000, the day before the airworthiness suspension; it never got the post-crash modifications and never flew again | Aussie Airliners, Heritage Concorde |
| It is stored at BA's maintenance base at the east end of Heathrow, usually beside the threshold of runway 27L | Heritage Concorde, Airportspotting, FlyerTalk |
| The clip shows it: delta wing and needle nose, parked next to the BA hangars by the 27L threshold (frames 0–5 s) | the original file |

- https://heritageconcorde.com/g-boab-208
- https://www.aussieairliners.org/concorde/g-boab/g-boab.html
- https://www.airportspotting.com/the-last-concorde-at-heathrow-whats-the-latest-on-alpha-bravo/
- https://britannica.com/technology/Concorde
- https://www.npr.org/2023/11/24/1211551109/concorde-last-flight-2003

## Build (the live clip is composited by ffmpeg, not by the sim)

The original file is not in the repo (Lucas's footage, 1080×1920, 30 fps); put it at `out/concorde/clip.mp4`.
`still.jpg` is its frame 134 (t = 4.4667 s), the freeze point. The sim draws that still in the card
(440, 480, 480×854), so the overlay hands over without a jump:

    ffmpeg -i out/concorde/silent.mp4 -i out/concorde/clip.mp4 -filter_complex "[1:v]scale=480:854,setsar=1[cl];[0:v][cl]overlay=440:480:enable='lt(t,4.4666)':eof_action=pass[v]" -map "[v]" -c:v libx264 -crf 18 -pix_fmt yuv420p out/concorde/comp.mp4

The clip's cabin noise (no music) goes into the mix for its first 4.6 s at −14 dB, faded out from 4.2 s.
