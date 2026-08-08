# Orchard Non-Functional Requirements

## Performance

- **Fast startup.** The app must be interactive within 2 seconds on a mid-range Android phone.
- **Fast transaction creation.** Adding a transaction must take under 5 seconds from tap to save.
- **Responsive UI.** Every interaction must provide visual feedback within 100ms.
- **Efficient storage.** The app must handle 10 years of transactions without degradation.

## Reliability

- **Never lose data.** Write operations are atomic where possible. Corruption is unacceptable.
- **Graceful degradation.** If a feature fails, the app continues to function. No cascading failures.
- **Predictable behavior.** The same action always produces the same result. No magic. No surprises.

## Security

- **Strong local protection.** PIN + security question + optional recovery key.
- **Encrypted at rest.** Sensitive data is encrypted using the Web Crypto API.
- **No data leakage.** Financial data never leaves the device without explicit user action.

## Scalability

- **Transaction volume.** Support 100,000+ transactions per user without performance loss.
- **Currency support.** Any ISO 4217 currency code must be supported without code changes.
- **Account types.** The architecture must accommodate new account types (investment, loan, crypto) without redesign.

## Maintainability

- **Modular architecture.** Each module has a single responsibility. Low coupling. High cohesion.
- **Self-documenting code.** Complex logic is commented. Function names describe behavior.
- **Testable design.** Pure functions where possible. Side effects isolated in services.
- **Versioned schema.** Database migrations are planned, not improvised.
