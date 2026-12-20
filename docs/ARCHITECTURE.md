# Architecture and business rules

## Goals

Pocket Money Flow is a static, installable, mobile-first finance application. Its core features work without internet and do not rely on a proprietary backend. Financial records are isolated by local profile and are never uploaded without an explicit backup authorization.

## Layers

```text
UI (React + TypeScript)
        |
Application session and feature operations
        |
Domain models and arithmetic
        |
Encrypted vault repository (Dexie / IndexedDB)
        |
Local storage and optional encrypted JSON backup adapter
```

The repository stores each profile as an encrypted vault rather than exposing unencrypted financial tables. This is a deliberate early-stage trade-off: a personal dataset is small enough to decrypt in memory after unlock, while future database and sync adapters can replace the implementation behind the domain boundary. The source uses integer cents and local ISO dates rather than floating-point money or UTC date slicing.

## Business decisions

- Each transaction has a unique ID, direction, area, amount, category, calendar date, payment method, and pending/settled state. Personal and driver views filter the same records; they never duplicate the same entry.
- Planned balance includes pending and settled records. Realized balance includes settled records only. The cumulative option includes prior months. Initial cash balances are not yet modeled as a separate account entity.
- An installment plan divides the original amount in integer cents, distributing the remainder across the first installments. Recurring entries use the original amount every month. The user chooses a finite schedule (up to 60 occurrences).
- Every generated series can be edited one record at a time or removed together. Editing a single record does not propagate to the series in v0.1.
- Credit card purchases on or after the closing day go to the next billing cycle. The due date is clamped for shorter months. A due day less than or equal to the closing day is treated as a following-month due date. Card expenses belong to the invoice due period; the original purchase date is retained. The credit limit is calculated using outstanding unpaid card records. Paying an invoice marks its underlying purchases settled rather than creating another expense.
- The driver module runs on Monday–Sunday local weeks. It computes recorded revenue less recorded expenses, cost and revenue per kilometer/hour, and weekly goals. These are bookkeeping estimates, not tax or accounting profit declarations. Enter all relevant costs and reserves to make the result meaningful. The user may include or exclude driver records from the dashboard without losing them.
- The local snapshot uses an encrypted JSON envelope and version number. Restoration replaces the selected profile's financial data only after decrypting and validating the source.
- Database version 2 adds a single remembered-session record containing a profile identifier and a non-extractable AES key. The application decrypts the latest stored vault at startup until explicit sign-out removes that record; profile deletion also removes its session. No password or key is included in exported backups. This is a trusted-device convenience, not protection against someone with access to the logged-in browser or malicious same-origin scripts.
- The driver and personal dashboards have a direct mode switch. The driver palette is derived from the active view, independently of the saved personal theme. New entries created using the global add action use the active dashboard area.
- Currency inputs share an integer-cent mask; entering digits from left to right shifts the decimal separator, and other numeric fields retain their normal units. Modal sheets preserve the underlying page scroll position and allow vertical scrolling only.

## Non-functional requirements

- Brazilian Portuguese UI; English source code and documentation.
- Mobile-friendly responsive layouts; accessible control labels and keyboard focus.
- Predictable offline operation after the first successful production load.
- Browser-compatible storage with explicit failure feedback, data export, and recovery procedures.
- Avoid external resources during normal local finance operation; the Google library is loaded only when the user initiates cloud authorization.

## Deliberate MVP limitations

No cross-device synchronization or central user directory; separate local passwords are required. The profile's password is not Google authentication. The Drive adapter needs a real OAuth client configuration and end-to-end testing. The app has not undergone third-party security review. Reports use a visual bar chart and category donut; there is no native bank connection, Open Finance, tax computation, account transfer ledger, unlimited recurrence engine, or platform-native notification guarantee.

## References

- https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API
- https://developer.mozilla.org/en-US/docs/Web/API/Web_Crypto_API
- https://developers.google.com/identity/oauth2/web/guides/use-token-model
- https://developers.google.com/workspace/drive/api/guides/manage-uploads
- https://developers.google.com/workspace/drive/api/guides/api-specific-auth
