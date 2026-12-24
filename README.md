# Clackables: free 3D React components with sound

[![Four Clackables 3D React components: a laptop, a keyboard key, a retro computer and a trophy](.github/banner.jpg)](https://clackables.com)

**Clackables is a library of interactive 3D React components with sound.** Press them, turn them, throw them. This repository holds the 143 free ones, open source under the MIT licence. They are built on Three.js and TypeScript, take your brand colour, and install with one shadcn command.

**[Play with them all at clackables.com](https://clackables.com/browse)**

## Install a 3D component with shadcn

You need a React project that is set up for shadcn. This adds the rocket, its engine and three.js:

```bash
npx shadcn@latest add https://clackables.com/r/rocket.json
```

For another component, swap `rocket` for any id in [the list below](#all-143-free-3d-components).

### Install without shadcn

Copy the component you want and the `engine` folder from [`components/clackables`](components/clackables) into your project, then install three.js:

```bash
npm install three
npm install -D @types/three
```

## Use a component in React

```tsx
import { Rocket } from "@/components/clackables/rocket";

export default function Hero() {
  return <Rocket color="#2459e0" size={320} />;
}
```

To run your own code when someone uses it, pass `onAct` from a client component:

```tsx
<Rocket onAct={() => console.log("lift-off")} />
```

| Prop | What it does |
| --- | --- |
| `color` | Any CSS hex colour |
| `size` | A number in pixels or any CSS length. Leave it out and the component fills its box |
| `text` | The words on it, where it has any. Split several with a vertical bar |
| `image` | A picture on it, where it has a screen or a frame |
| `value` | A number it shows, where it has one |
| `onAct` | Runs when someone uses it |

## Add components with Claude Code, Cursor and other AI tools

Clackables has an MCP server, so an AI coding tool can search the library and add components for you. In Claude Code:

```bash
claude mcp add --transport http clackables https://clackables.com/mcp && claude mcp login clackables
```

Your browser opens. Sign in for free and press Allow. [Set it up in Cursor or Codex](https://clackables.com/mcp).

## All 143 free 3D components

### Portfolio

| Component | Id | What it does |
| --- | --- | --- |
| [Laptop](https://clackables.com/c/laptop) | `laptop` | Opens and shows your site |
| [Desk lamp](https://clackables.com/c/desk-lamp) | `desk-lamp` | Pull the cord, light comes on |
| [Business card](https://clackables.com/c/business-card) | `business-card` | Flips to your contact details |
| [Coffee mug](https://clackables.com/c/coffee-mug) | `coffee-mug` | Steams, tap to sip |
| [Polaroid stack](https://clackables.com/c/polaroid-stack) | `polaroid-stack` | Flick through projects |
| [Sticky notes](https://clackables.com/c/sticky-notes) | `sticky-notes` | Peel one to read |
| [Rubber duck](https://clackables.com/c/rubber-duck) | `rubber-duck` | Squeaks |
| [Pencil](https://clackables.com/c/pencil) | `pencil` | Draws a line |
| [Name plate](https://clackables.com/c/name-plate) | `name-plate` | Your name, flips to your role |
| [Plant](https://clackables.com/c/plant) | `plant` | Grows a leaf with each tap |

### Hero pieces

| Component | Id | What it does |
| --- | --- | --- |
| [Split-flap board](https://clackables.com/c/split-flap-board) | `split-flap-board` | Flips to your words |
| [Word keys](https://clackables.com/c/word-keys) | `word-keys` | Your word as keys that play notes |
| [Puzzle cube](https://clackables.com/c/puzzle-cube) | `puzzle-cube` | Twists a layer at each tap |
| [Newton's cradle](https://clackables.com/c/newtons-cradle) | `newtons-cradle` | Swings and clacks |
| [Flip clock](https://clackables.com/c/flip-clock) | `flip-clock` | Shows the real time |

### Controls

| Component | Id | What it does |
| --- | --- | --- |
| [Big button](https://clackables.com/c/big-button) | `big-button` | Presses down |
| [Toggle](https://clackables.com/c/toggle) | `toggle` | Flips on or off |
| [Knob](https://clackables.com/c/knob) | `knob` | Turns with a click per step |
| [Slider](https://clackables.com/c/slider) | `slider` | Slides to a value |
| [Keyboard key](https://clackables.com/c/keyboard-key) | `keyboard-key` | One key, any letter |
| [Light switch](https://clackables.com/c/light-switch) | `light-switch` | The room goes dark |
| [Lever](https://clackables.com/c/lever) | `lever` | Pulls down |
| [Checkbox](https://clackables.com/c/checkbox) | `checkbox` | Ticks with a stamp |

### Shop

| Component | Id | What it does |
| --- | --- | --- |
| [Gift box](https://clackables.com/c/gift-box) | `gift-box` | Lid pops off |
| [Shopping bag](https://clackables.com/c/shopping-bag) | `shopping-bag` | Catches what you add |
| [Price tag](https://clackables.com/c/price-tag) | `price-tag` | Swings and flips |
| [Cardboard parcel](https://clackables.com/c/cardboard-parcel) | `cardboard-parcel` | Tape rips, flaps open |
| [Shopping cart](https://clackables.com/c/shopping-cart) | `shopping-cart` | Rolls and fills |
| [Coin](https://clackables.com/c/coin) | `coin` | Flips |
| [Coupon](https://clackables.com/c/coupon) | `coupon` | Tears along the line |

### SaaS and AI

| Component | Id | What it does |
| --- | --- | --- |
| [Padlock](https://clackables.com/c/padlock) | `padlock` | Snaps shut |
| [Browser window](https://clackables.com/c/browser-window) | `browser-window` | Shows your screenshot |
| [Phone](https://clackables.com/c/phone) | `phone` | Shows your app, tilts |
| [Rocket](https://clackables.com/c/rocket) | `rocket` | Launches |
| [Bar chart](https://clackables.com/c/bar-chart) | `bar-chart` | Bars rise to your numbers |
| [Cloud](https://clackables.com/c/cloud) | `cloud` | Takes in files |
| [Light bulb](https://clackables.com/c/light-bulb) | `light-bulb` | Switches on |

### Feedback and loading

| Component | Id | What it does |
| --- | --- | --- |
| [Loader blocks](https://clackables.com/c/loader-blocks) | `loader-blocks` | Tumble while waiting |
| [Progress tube](https://clackables.com/c/progress-tube) | `progress-tube` | Fills to a real percentage |
| [Confetti cannon](https://clackables.com/c/confetti-cannon) | `confetti-cannon` | Fires on success |
| [Success stamp](https://clackables.com/c/success-stamp) | `success-stamp` | Thumps down a tick |
| [Paper plane](https://clackables.com/c/paper-plane) | `paper-plane` | Flies when a form is sent |
| [Notification bell](https://clackables.com/c/notification-bell) | `notification-bell` | Swings and rings |
| [Speech bubble](https://clackables.com/c/speech-bubble) | `speech-bubble` | Pops open |
| [Trash can](https://clackables.com/c/trash-can) | `trash-can` | Lid flips, paper drops in |

### Food and cafe

| Component | Id | What it does |
| --- | --- | --- |
| [Coffee cup](https://clackables.com/c/coffee-cup) | `coffee-cup` | Lid pops, steam rises |
| [Ice cream](https://clackables.com/c/ice-cream) | `ice-cream` | Scoops stack |
| [Soda can](https://clackables.com/c/soda-can) | `soda-can` | Cracks open |
| [Donut](https://clackables.com/c/donut) | `donut` | Spins, sprinkles jump |

### Music

| Component | Id | What it does |
| --- | --- | --- |
| [Headphones](https://clackables.com/c/headphones) | `headphones` | Play a beat |
| [Microphone](https://clackables.com/c/microphone) | `microphone` | Lights up on air |
| [Metronome](https://clackables.com/c/metronome) | `metronome` | Ticks to a tempo |

### Photo, film and art

| Component | Id | What it does |
| --- | --- | --- |
| [Camera](https://clackables.com/c/camera) | `camera` | Shutter clicks, photo slides out |
| [Film clapper](https://clackables.com/c/film-clapper) | `film-clapper` | Snaps shut |
| [Picture frame](https://clackables.com/c/picture-frame) | `picture-frame` | Swaps photos |

### Travel and property

| Component | Id | What it does |
| --- | --- | --- |
| [Globe](https://clackables.com/c/globe) | `globe` | Spin it, pins on your cities |
| [Map pin](https://clackables.com/c/map-pin) | `map-pin` | Drops and bounces |
| [Suitcase](https://clackables.com/c/suitcase) | `suitcase` | Snaps open |
| [House key](https://clackables.com/c/house-key) | `house-key` | Turns and unlocks |

### Fun

| Component | Id | What it does |
| --- | --- | --- |
| [Rosso](https://clackables.com/c/rosso) | `rosso` | Revs and drifts |
| [Dice](https://clackables.com/c/dice) | `dice` | Roll them |
| [Spinning top](https://clackables.com/c/spinning-top) | `spinning-top` | Spins and wobbles |
| [Yo-yo](https://clackables.com/c/yo-yo) | `yo-yo` | Drops and returns |

### Events and weddings

| Component | Id | What it does |
| --- | --- | --- |
| [Envelope](https://clackables.com/c/envelope) | `envelope` | Opens to your invitation |
| [Balloon](https://clackables.com/c/balloon) | `balloon` | Floats, then pops |
| [Ticket](https://clackables.com/c/ticket) | `ticket` | Tears off its stub |

### Health and dental

| Component | Id | What it does |
| --- | --- | --- |
| [Heart](https://clackables.com/c/heart) | `heart` | Beats faster when tapped |
| [Tooth](https://clackables.com/c/tooth) | `tooth` | Gets a polish and shines |
| [Pill capsule](https://clackables.com/c/pill-capsule) | `pill-capsule` | Opens and spills its beads |
| [Thermometer](https://clackables.com/c/thermometer) | `thermometer` | Climbs to your value |

### Gym and sport

| Component | Id | What it does |
| --- | --- | --- |
| [Dumbbell](https://clackables.com/c/dumbbell) | `dumbbell` | Does a rep |
| [Stopwatch](https://clackables.com/c/stopwatch) | `stopwatch` | Starts, stops and resets |
| [Football](https://clackables.com/c/football) | `football` | Gets kicked and comes back |
| [Water bottle](https://clackables.com/c/water-bottle) | `water-bottle` | Fills to your value |

### Money and law

| Component | Id | What it does |
| --- | --- | --- |
| [Credit card](https://clackables.com/c/credit-card) | `credit-card` | Taps to pay, shows your name |
| [Piggy bank](https://clackables.com/c/piggy-bank) | `piggy-bank` | Takes a coin |
| [Wallet](https://clackables.com/c/wallet) | `wallet` | Opens to your cards |
| [Calculator](https://clackables.com/c/calculator) | `calculator` | Adds it up |

### School and kids

| Component | Id | What it does |
| --- | --- | --- |
| [Open book](https://clackables.com/c/open-book) | `open-book` | Turns its pages |
| [Graduation cap](https://clackables.com/c/graduation-cap) | `graduation-cap` | Flies up and lands |
| [Beaker](https://clackables.com/c/beaker) | `beaker` | Bubbles and changes colour |
| [Alphabet blocks](https://clackables.com/c/alphabet-blocks) | `alphabet-blocks` | Tumble and spell your word |

### Cars and building

| Component | Id | What it does |
| --- | --- | --- |
| [Sports car](https://clackables.com/c/sports-car) | `sports-car` | Revs and does a lap |
| [Car wheel](https://clackables.com/c/car-wheel) | `car-wheel` | Spins and brakes |
| [Hammer](https://clackables.com/c/hammer) | `hammer` | Drives a nail |
| [Traffic cone](https://clackables.com/c/traffic-cone) | `traffic-cone` | Wobbles and rights itself |

### Home and garden

| Component | Id | What it does |
| --- | --- | --- |
| [Armchair](https://clackables.com/c/armchair) | `armchair` | Takes a bounce |
| [Candle](https://clackables.com/c/candle) | `candle` | Lights and blows out |
| [Watering can](https://clackables.com/c/watering-can) | `watering-can` | Waters a sprout |

### Other holidays

| Component | Id | What it does |
| --- | --- | --- |
| [Easter egg](https://clackables.com/c/easter-egg) | `easter-egg` | Cracks open |

### Christmas and New Year

| Component | Id | What it does |
| --- | --- | --- |
| [Christmas tree](https://clackables.com/c/christmas-tree) | `christmas-tree` | Lights up |
| [Bauble](https://clackables.com/c/bauble) | `bauble` | Swings and shines |
| [Candy cane](https://clackables.com/c/candy-cane) | `candy-cane` | Spins its stripes |
| [New Year countdown](https://clackables.com/c/new-year-countdown) | `new-year-countdown` | Counts to midnight on New Year's Eve |
| [Advent calendar](https://clackables.com/c/advent-calendar) | `advent-calendar` | Opens today's door |
| [Parol](https://clackables.com/c/parol) | `parol` | A Filipino star lantern that lights in patterns |
| [Fairy lights](https://clackables.com/c/fairy-lights) | `fairy-lights` | Twinkle in your colours |
| [Snowman](https://clackables.com/c/snowman) | `snowman` | Tips its hat |
| [Santa hat](https://clackables.com/c/santa-hat) | `santa-hat` | Bounces its bobble |
| [Christmas stocking](https://clackables.com/c/christmas-stocking) | `christmas-stocking` | Fills with gifts |
| [Sleigh](https://clackables.com/c/sleigh) | `sleigh` | Glides off and returns |
| [Reindeer](https://clackables.com/c/reindeer) | `reindeer` | Leaps |
| [Wreath](https://clackables.com/c/wreath) | `wreath` | Its bow shakes and berries glow |
| [Gingerbread house](https://clackables.com/c/gingerbread-house) | `gingerbread-house` | Lights its windows |
| [Christmas cracker](https://clackables.com/c/christmas-cracker) | `christmas-cracker` | Pulls apart with a snap |
| [Star topper](https://clackables.com/c/star-topper) | `star-topper` | Spins and shines |
| [Fireplace](https://clackables.com/c/fireplace) | `fireplace` | Crackles to life |
| [Hot cocoa](https://clackables.com/c/hot-cocoa) | `hot-cocoa` | Melts its marshmallows |
| [Gift sack](https://clackables.com/c/gift-sack) | `gift-sack` | Spills presents |
| [Chimney](https://clackables.com/c/chimney) | `chimney` | A present drops in |
| [Jingle bells](https://clackables.com/c/jingle-bells) | `jingle-bells` | Shake and ring |
| [Christmas card](https://clackables.com/c/christmas-card) | `christmas-card` | Opens to your message |
| [Letter to Santa](https://clackables.com/c/letter-to-santa) | `letter-to-santa` | Folds and flies off |
| [Present stack](https://clackables.com/c/present-stack) | `present-stack` | Hops one by one |
| [Mistletoe](https://clackables.com/c/mistletoe) | `mistletoe` | Swings and sparkles |
| [Snowflake](https://clackables.com/c/snowflake) | `snowflake` | Spins into a new pattern |
| [Sled](https://clackables.com/c/sled) | `sled` | Races down a slope |
| [Ice skates](https://clackables.com/c/ice-skates) | `ice-skates` | Carve a line |
| [Skis](https://clackables.com/c/skis) | `skis` | Jump and land |
| [Winter boots](https://clackables.com/c/winter-boots) | `winter-boots` | Stomp off the snow |
| [Mittens](https://clackables.com/c/mittens) | `mittens` | Clap |
| [Christmas jumper](https://clackables.com/c/christmas-jumper) | `christmas-jumper` | Lights up its pattern |
| [Roast turkey](https://clackables.com/c/roast-turkey) | `roast-turkey` | Lifts its silver lid |
| [Christmas pudding](https://clackables.com/c/christmas-pudding) | `christmas-pudding` | Catches a blue flame |
| [Yule log](https://clackables.com/c/yule-log) | `yule-log` | Gets a dusting of sugar |
| [Market stall](https://clackables.com/c/market-stall) | `market-stall` | Opens its shutters |
| [Snowy cabin](https://clackables.com/c/snowy-cabin) | `snowy-cabin` | Lights up and smokes |
| [Ski lift](https://clackables.com/c/ski-lift) | `ski-lift` | Carries its chairs |
| [Snow plough](https://clackables.com/c/snow-plough) | `snow-plough` | Clears the road |
| [Ice rink](https://clackables.com/c/ice-rink) | `ice-rink` | A skater does a spin |
| [North Pole sign](https://clackables.com/c/north-pole-sign) | `north-pole-sign` | Points to your places |
| [Nice list](https://clackables.com/c/nice-list) | `nice-list` | Unrolls to your names |
| [Tree on a car](https://clackables.com/c/tree-on-a-car) | `tree-on-a-car` | Drives home |
| [Year numbers](https://clackables.com/c/year-numbers) | `year-numbers` | Roll over to the new year |
| [Midnight ball](https://clackables.com/c/midnight-ball) | `midnight-ball` | Drops and lights up |
| [Champagne tower](https://clackables.com/c/champagne-tower) | `champagne-tower` | Fills from the top |
| [Sparkler](https://clackables.com/c/sparkler) | `sparkler` | Burns and throws sparks |
| [Firecrackers](https://clackables.com/c/firecrackers) | `firecrackers` | Go off in a string |
| [Party hat](https://clackables.com/c/party-hat) | `party-hat` | Pops up with streamers |
| [Party horn](https://clackables.com/c/party-horn) | `party-horn` | Unrolls and toots |
| [Fortune cookie](https://clackables.com/c/fortune-cookie) | `fortune-cookie` | Cracks to your message |
| [Lucky envelope](https://clackables.com/c/lucky-envelope) | `lucky-envelope` | Opens to gold coins |
| [Clock tower](https://clackables.com/c/clock-tower) | `clock-tower` | Strikes twelve |

## Questions

### Are these 3D React components free for commercial use?

Yes. Everything in this repository is under the [MIT licence](LICENSE), so you can use it in personal, commercial and client projects.

### Do they work with Next.js?

Yes. Each file starts with `"use client"`, so you can import it into a Next.js App Router page. They use React 19. See [how to use Three.js with Next.js](https://clackables.com/guides/three-js-next-js).

### Do I need React Three Fiber?

No. The components use three.js directly, and it is the only package they add. See [React Three Fiber vs Three.js](https://clackables.com/guides/react-three-fiber-vs-three-js).

### Do they respect reduced motion and dark mode?

Yes. They follow light and dark mode, and they move less for people who ask their device for less motion.

### Where do the sounds come from?

From short CC0 recordings by Freesound contributors and Kenney, and from sounds made in code.

### What is the difference between free and Pro?

These 143 are free and open source. [Clackables Pro](https://clackables.com/pricing) adds 207 more, and every new one, for one payment. Pro code is not in this repository.

## Guides

- [Three.js portfolio examples, and how to build each part](https://clackables.com/guides/three-js-portfolio-examples)
- [How to make a 3D portfolio website](https://clackables.com/guides/how-to-make-a-3d-portfolio-website)
- [How to use Three.js in React](https://clackables.com/guides/three-js-react)
- [Three.js performance tips for phones and laptops](https://clackables.com/guides/three-js-performance)
- [All guides](https://clackables.com/guides)

## Ideas and problems

[Open an issue](https://github.com/snplmntn/clackables/issues), or [tell us on the site](https://clackables.com/feedback) without an account.
