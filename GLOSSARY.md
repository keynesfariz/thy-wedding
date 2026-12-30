# ThyWedding

A platform where couples, planners, and vendors build, style, and publish customized digital wedding invitations, share or license visual designs, and manage guest attendance and wishes.

## Language

### Core Workspace

**Account**:
A signed-in person's personal profile and **AI Credit** wallet across **Weddings**. Carries a personal name (`Your Name`, shown to **Collaborators** and as creator credit in the **Shared Gallery**), distinct from the **Couple** or **Wedding** name.
_Avoid_: Display name (without clarifying it is personal), wedding profile

**Wedding**:
A couple's workspace holding event details, **Occasions**, enabled **Features**, media, **Guests**, billing records, and **Designs**.
_Avoid_: Project, site, workspace

**Couple**:
The two **Partners** celebrating a **Wedding**. Canonical in domain docs and user-facing UI labels (`Couple`, `Save Couple`, `Couple Reply`).
_Avoid_: Partners (for the couple as a whole or the page/nav title)

**Partner**:
One individual member of a **Couple** (e.g., Partner 1 or Partner 2).
_Avoid_: Spouse, bride/groom (as generic labels)

**Wedding Media Library**:
The images stored for one **Wedding**. A file counts once toward storage across all placements. Detaching removes one placement. Permanent deletion removes the file and all its placements. SVGs are exclusive to logos, and private AI references cannot be placed in the invitation. User-facing navigation may use the shorthand `"Media Library"`.

**Collaborator**:
A person granted access to manage a **Wedding** alongside or on behalf of the **Couple**, such as a **Partner**, bridesmaid, or wedding vendor. User-facing UI labels use `"Collaborators"`.
_Avoid_: Team, team member, editor, user

**Occasion**:
A distinct ceremony or gathering within a **Wedding** (such as Sangjit, Holy Matrimony, Akad Nikah, Reception, or After Party) with its own **Rundown**, venue, dress code, guest information, travel guidance, and invited **Guests**. Canonical in domain docs and code; user-facing UI labels use "Events".
_Avoid_: Sub-event, schedule item, session (and avoid "Occasion" in user-facing UI copy)

**Rundown**:
The ordered event-day schedule inside an **Occasion**, distinct from the couple's Love Story milestones.
_Avoid_: Timeline, itinerary, agenda

**Feature**:
A modular capability on a **Wedding** — either included in the base offering (such as **Occasions** or **FAQ**) or enabled as a paid add-on (such as Smart RSVP, Photo Gallery, **Cash Fund**, or **Wedding Wishes**) — with customizable display titles. User-facing UI labels use `"FAQ"`, `"Cash Fund & Registry"`, and `"Wishes"` (shorthand for **Wedding Wishes**).
_Avoid_: Module, plugin, add-on (for base features), FAQs, Gifts (for Cash Fund & Registry)

**Guest**:
A person or party invited to one or more **Occasions** of a **Wedding**, who visits the published invitation via a personalized link and optional **RSVP Token**.
_Avoid_: Visitor, attendee, invitee

**RSVP Token**:
A unique credential issued to a **Guest** that identifies their invitation scope — including which **Occasions** they are invited to — when responding to a **Wedding**.
_Avoid_: Invite code, guest key, pass

**Wish**:
A congratulatory message posted to a **Wedding**'s **Wedding Wishes** guestbook, optionally linked to a **Guest**'s attendance and carrying a couple reply.
_Avoid_: Comment, guestbook entry, note

### Design & Shared Gallery

**Design**:
A named visual theme belonging to a **Wedding** (or authored by a SaaS Admin), optionally created as a **Remix** of another **Design**.
_Avoid_: Template (except for **Studio Design**), theme, skin

**Design Version**:
An immutable styling snapshot generated under a **Design**; one **Design Version** can be published live for a **Wedding**.
_Avoid_: Draft, revision, variant

**Shared Gallery**:
The public showcase of **Community Designs** and **Studio Designs**, always previewed with anonymized demo wedding content and placeholder media while crediting each **Design**'s creator.
_Avoid_: Marketplace, template store, showcase

**Community Design**:
A **Design** created by a couple or **Collaborator** and published to the **Shared Gallery**, listed as either **Open** (free for others to **Remix**) or **Exclusive** (paid upgrade; previewable via anonymized link for inspiration only and locked from remixing).
_Avoid_: User template, public design, private design

**Studio Design**:
An official **Design** authored by a SaaS Admin and offered in the **Shared Gallery** as a free or paid starting point for couples to **Remix**.
_Avoid_: Official template, premium template, admin theme

**Remix**:
A new **Design** derived from an **Open** **Community Design** or a **Studio Design**, linked back to its source **Design** for attribution and **AI Credit** rewards.
_Avoid_: Fork, clone, copy

**AI Credit**:
A consumable unit spent to generate or revise a **Design Version** through the AI Design Canvas, granted as starter credits or earned when another **Wedding** creates a **Remix** of an **Open** **Community Design**.
_Avoid_: Token, generation point, quota
