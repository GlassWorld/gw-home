# Project Summary

## Overview

`gw-home` is a community platform that manages a Nuxt3 frontend and a Spring Boot backend in a single repository.

## Tech Stack

| Category | Technology |
|------|------|
| Backend Language | Java 21 |
| Backend Framework | Spring Boot 3.3.5 |
| DB Access | MyBatis 3.0.3 |
| Database | PostgreSQL (server version depends on the target environment) |
| JDBC Driver | org.postgresql:postgresql 42.7.4 |
| Auth | Spring Security + jjwt 0.12.6 |
| Build | Gradle Multi-module |
| Frontend Framework | Nuxt3 (package.json range: ^3.16.0; resolved version in package-lock.json) |
| Frontend Language | TypeScript |

## Module Structure

| Module | Role |
|------|------|
| `gw-home-share` | Shared DTOs, VO/JVO, exceptions, utilities, policies, security components |
| `gw-home-api` | Controllers, services, request and response DTOs, converters |
| `gw-home-infra-db` | Mapper interfaces, Mapper XML, DDL, DB configuration |
| `gw-home-ui` | Nuxt frontend with pages, composables, stores, and types |

`projectName` is managed in `gradle.properties`.

## Domains

```text
account   signup, withdrawal, account management
auth      login, token handling
profile   profile read and update
board     board post CRUD
comment   comments and replies
file      file upload
tag       tag management
favorite  likes and favorites
admin     admin features
notice    notices
work      work units, todos, and notifications
life      personal todos and daily checks
note      private notes, folders, tags, work links, and trash
vault     credentials with encrypted passwords and categories
```

Domain names above follow the current controller packages. Dependency versions are maintained in `gradle/libs.versions.toml` and `gw-home-ui/package.json` / `package-lock.json`; update this summary when those facts change.

## Quick References

- Absolute rules: `.ai/CORE_RULES.md`
- Routing: `.ai/index/routing.md`
- Work documents: `.ai/index/work-docs.md`
- Context loading: `.ai/index/references.md`
- Skill lookup: `.ai/index/skills.md`
