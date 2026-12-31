# Academic Dashboard

A small personal dashboard. This repository holds only the website's code and a
scrambled login. It contains no personal information. Everything shown on the
site is kept in a separate private repository.

- **Open it:** go to the site and type the password. Each browser stays signed in.
- **First time:** the site shows three short steps: make a GitHub key, paste it, choose a password.
- **Key expired or password forgotten:** choose "Set up again" on the sign-in page. The data is safe.
- **Help:** the Guide tab explains the rest.

How the login works: the GitHub key is encrypted in the browser with the
password and saved here as `login.json`. The password is never saved or sent.

Tests (all test data is invented):

```bash
node --test tests/unit.test.mjs
for t in basics login calendar work-tabs study-tabs more-tabs wins calm; do node tests/$t.cjs; done
```
