# Security

## Report a problem

Please report security problems privately. Do not open a public issue.

1. Go to the repository's [private report form](https://github.com/volodya4u/InventoryManagement/security/advisories/new).
   You need a GitHub account.
2. Describe what an attacker could do, the steps to reproduce it, and the commit you tested.
3. Leave out real passwords, customer data and database files.

Only you and the maintainer can see the report. One person maintains this project, so there is no guaranteed response
time. Once a problem is fixed, the maintainer can publish an advisory, and will credit you if you want.

## Supported versions

There is no release yet. Fixes go to the latest commit on `main`.

## What is in scope

- **The application:** for example, reading or changing data without signing in, taking over a session, or running a script
  through a name, note or uploaded image.
- **The agent harness and CI:** for example, a hook that lets an agent read a secret it should not, or a workflow that lets
  a pull request run with more rights than it needs.

## Known limits

The application is built for one administrator on one computer. These limits are already recorded, so please do not report
them on their own. A way to use one of them from another computer in the default setup would be a real problem.

- It uses plain HTTP, and the session cookie has no `Secure` flag. By default the server accepts connections from its own
  computer only, so do not expose it to a network.
- Nothing slows down password guessing, and there is no second sign-in factor.
- The first password, set through an environment variable, is not checked for length or strength.
- The database is an ordinary, unencrypted file. Anyone who can read it can read the shop's data. The password is stored
  only as a bcrypt hash.
- The agent log is a plain file in the repository, so a careful forgery could pass the evidence gates
  ([ADR-0005](docs/adr/0005-evidence-integrity.md)).

The [requirements](docs/requirements.md) (NFR-1 to NFR-11 and NFR-23) describe the security behaviour in detail.
