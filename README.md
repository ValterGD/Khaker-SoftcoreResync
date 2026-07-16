# Softcore

This is an upgraded Softcore release for SPT 3.11, based on Khaker's Softcore, with some personal balance adjustments.

Single-player Tarkov rebalance focused on economy and crafting — survival / RPG pacing instead of flea meta rush.

**Requires SPT 3.11.** Softcore **3.3.0**.

A new profile is recommended when enabling progressive stash / secure containers or experimental trader options.

## Economy & flea

- Pacifist flea (and Fence): buy meds, barter, food, and info — not combat loot meta
- Barter-focused flea: purchase with FiR / crafted items instead of mostly cash
- Flea prices matched to handbook / trader data (live flea snapshot removed)
- Selling on flea disabled by default (Softcore balance assumes this)
- Quest keys and marked keys can appear on flea via configurable whitelists
- Small craft/utility whitelist (e.g. knives, PM(t), headsets)

## Hideout

- Much faster construction and crafts (defaults are aggressive; tune in config)
- Faster bitcoin / moonshine / purified water / Cultist Circle timers
- Higher fuel consumption to compensate
- Scav case reward cleanup / rebalance options
- Progressive + bigger stash options built in (no separate Progressive Stash mod required)
- Extra / rebalanced crafts (stimulants, medical, etc.)

## Other tweaks

- Flea opens at level 5 (configurable)
- Progressive / bigger secure containers
- Insurance rebalance (defaults): Prapor ~60% return, immediate, ~5% cost; Therapist ~80% return, immediate, ~25% cost
- Faster examine, backpack restriction removal, bigger currency stacks, skill exp buffs, and more

Every option is toggleable in `config/config.json5`.

## Configuration

Edit `config/config.json5`, or use the local config editor:

1. Run `OpenConfigEditor.bat` from the Softcore folder  
2. Open the browser page it starts  
3. Toggle options and save (creates `config.json5.bak`)

## Notes

- Physical Bitcoin remains blocked from flea purchasing by default BSG/SPT rules; Softcore no longer ships a separate “unban bitcoins for barters” toggle.
- `skierUsesEuros` is experimental and can require profile `salesSum` adjustment on existing characters.
- Optional companion for flea UI examine icons: [UI Fixes](https://forge.sp-tarkov.com/mod/1342/ui-fixes) (client mod — not part of Softcore).

## Compatibility

- Target: **SPT ~3.11**
- Author: ODT (upstream Softcore); this tree includes SPT 3.11 hardening and local tooling
