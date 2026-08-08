# Orchard Architecture

## The Golden Rule

**Services are sovereign.** Only service modules touch the database. The UI asks; services answer. No exceptions.

---

## The Financial Engine

Orchard's heart is not a single service. It is a collection of specialized engines, each responsible for one domain of financial truth.

| Engine | Responsibility |
|---|---|
| **Balance Engine** | Computes exact wallet balances from transactions. Read-only. Never guesses. |
| **Forecast Engine** | Projects future balances based on known income, expenses, and recurring patterns. |
| **Budget Engine** | Tracks spending against user-defined limits. Alerts when thresholds approach. |
| **Simulation Engine** | Runs "what-if" scenarios without modifying real data. Temporary, discardable. |
| **Analytics Engine** | Identifies patterns, averages, trends, and anomalies in historical data. |
| **Goal Engine** | Calculates progress toward savings goals and suggests paths to completion. |

The UI and AI layers interact with these engines through clean APIs. They never bypass them.

---

## Core Architectural Principles

1. **Integer Money** — All amounts stored in the smallest currency unit (e.g., 4500 for QAR 45.00). Floats are forbidden.
2. **Immutable Records** — Every record has an ID and timestamp. Updates create new objects. Old data is never mutated in place.
3. **Soft Delete Only** — Nothing is ever erased. Records are marked `isDeleted`. History is sacred.
4. **The UI Never Calculates** — The UI displays. The engine calculates. The AI interprets. Separation is absolute.
5. **Event-Driven** — The app uses an event bus. When data changes, events fire. The AI layer (when it arrives) listens to these events. It never writes directly.
6. **Multi-Currency by Design** — Each wallet has its own currency. The app has one Home Currency for reporting. Exchange rates are cached and timestamped.
7. **PIN Protection** — The app is a vault. Identity verification is mandatory. Security is not optional.

---

## Technology Stack

| Layer | Technology | Why |
|---|---|---|
| Language | Vanilla JavaScript (ES6 modules) | No build tools. Works in Acode preview. Understandable line by line. |
| Storage | IndexedDB | Async, structured, large capacity. Replaces localStorage. |
| Styling | Vanilla CSS with design tokens | No frameworks. No dependencies. Controllable. |
| Crypto | Web Crypto API (SHA-256) | Industry standard. Built into every browser. |
| AI Layer (Future) | Local event bus + optional cloud | All core features work offline. Cloud is additive. |

---

## Project Structure

