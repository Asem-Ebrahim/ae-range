# AE Range

A cyber defence lab in the browser. Build a company network, let a simulated attack loose on it, and defend it. Every decision is measured by the damage it prevented.

![An infected web shop under a glass cover, and the way the attacker took to the database](docs/defend.png)

The page speaks English and Arabic. Everything in it is simulated: there is no malware, no scanning and no real system involved, so it is safe to use in any classroom.

## What students do

1. **Watch.** Alerts come in, some from the attack and some from everyday work. They look alike until somebody investigates.
2. **Decide.** Isolate a device, disable an account, block an address, save evidence, rebuild, restore. There are 21 orders, a team of three to carry them out, and every order takes time.
3. **Report.** How did the attacker get in, where, and did data leave?
4. **Learn.** The report shows what really happened, what each decision was worth, and what to work on next.

Seven exercises are ready, from a fake invoice at a school to a manipulated update in a factory. Mistakes have the consequences they have in real life. Change a password while the computer is still infected, and the attacker has the new one too. Clean up quickly, and the backdoor stays.

## How decisions are measured

The attack is a simulation that always gives the same result for the same orders. That makes honest comparisons possible:

- **Damage prevented** is the difference between the attack without any defence and the attack with yours. The cost of your own outages counts against you.
- **The worth of one decision** comes from playing the whole attack again without it.
- **Response time** runs from the way in until the attack is noticed, and until the attacker gets no further.

| Part of the score | Points |
| --- | --- |
| Damage prevented | 40 |
| Decisions, right or needless | 25 |
| Response time | 20 |
| Cleanup and report | 15 |

Doing nothing scores 0. Pulling every plug in the first minute stays below 35, because a company that stands still is damaged too. Both are checked by the tests.

## Build your own

Generate a network for a shop, a school, a clinic, a factory or a bank, then change its zones, devices, people and connections. Put an attack together from 14 steps, each with its number in [MITRE ATT&CK](https://attack.mitre.org/). While you work, the page tells you whether the attack would succeed and where it would get stuck.

A lab is saved as a file or shared as a link. The link contains the whole lab, so no server is needed.

![Building a lab](docs/build.png)

## With a class

Everybody defends the same company at the same time. The teacher sees each student live and saves the results as a table.

```
npm install
npm run build
npm start -- --lan
```

You need [Node.js](https://nodejs.org) 24 or newer. The server prints one address for the teacher and one for the students, who join with a code. Without `--lan` only your own computer can connect.

The server does not believe any score that a browser sends. It keeps the orders of each student and calculates the score itself. It has no database: when you stop it, the class is gone. The connection is not encrypted, so use it in a network you trust.

## How it is built

| Part | What it does |
| --- | --- |
| `engine` | The simulation, the score, the network generator and the hints. Plain TypeScript without any dependency |
| `web` | The page. Preact for the panels, Three.js and GLSL for the table |
| `server` | The classroom server. Only what Node.js brings along |

The same engine runs in the browser and on the server. [DECISIONS.md](DECISIONS.md) explains the rest.

```
npm test
npm run check
```

## What it is not

The numbers are chosen so that priorities come out right, and they are not a forecast for a real company. The attacker follows a plan and reacts to what you do, but does not invent new tricks. The lab teaches how to decide under pressure. It does not teach how to use a certain security product.

## License

MIT, © 2026 Asem Ebrahim
