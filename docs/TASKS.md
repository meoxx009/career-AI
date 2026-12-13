# CareerAI — Execution Tasks

This is the build order. Do not start P1 until the P0 release gate in `PRD.md` passes.

## Phase 0 — workspace and decision log

- [ ] Create git repository and set default branch.
- [ ] Read `PRD.md`, `ARCHITECTURE.md`, `RULES.md`, `DESIGN.md`, `UI-UX-RULES.md` before generating UI.
- [ ] Record team, event deadline, target demo duration and chosen deployment target in `MEMORY.md`.
- [ ] Verify Antigravity can run the chosen Node version and local app; document any mismatch.
- [ ] Add `.env.example`, `.gitignore`, strict TypeScript and README run commands.

## Phase 1 — visual foundation

- [x] Install React/TypeScript/Vite/Tailwind and only necessary dependencies.
- [x] Add font loading with free licensed display/body/Hindi fallback; avoid copying Coolvetica.
- [x] Add colour, spacing, type and radius CSS variables from `DESIGN.md`.
- [x] Build `AppShell`, `PrimaryButton`, `BentoCard`, `SourceLabel`, `StatusBadge`, `ProgressPill`.
- [x] Build static landing, onboarding and dashboard responsive at 360/768/1280 widths.
- [x] Run keyboard and contrast pass before adding data.
- [x] **Prompt 02 Gate:** Natural color token (#9F886F) added; Frontend path card uses .natural-card; all hardcoded Rahul demo metrics removed from landing; professional multi-column footer rendered; storage banner hidden on /; Gate 2 verified (16 files, 154 tests pass).

## Phase 2 — deterministic data and auth

- [x] Create Supabase project without committing secrets.
- [x] Add SQL migration for core tables, indexes, timestamps and constraints.
- [x] Enable RLS on every user-owned table; add seed data policies.
- [x] Add `profiles`, sign-in, sign-out, reset-password and account-delete UX.
- [x] Test anonymous, user A and user B reads/writes (Gate 09 & Gate 10 passed).
- [x] Add synthetic Rahul demo mode with a visible `Fictional demo data` badge.

## Phase 3 — assessment and role comparison

- [x] Import `data/skills.csv`, `roles.csv`, `role-skill-requirements.csv`, `assessment-questions.csv`.
- [x] Build resumable 18-question assessment with save/resume and accessible untimed mode.
- [x] Implement pure scoring functions: skill observations, coverage, alignment, gaps and tie-break.
- [x] Add unit tests for empty, null, perfect, over-target, partial-coverage and boundary cases.
- [x] Build role comparison and role detail screens with evidence/source labels.
- [x] **Prompt 04 Gate:** Multi-stage intake (Class 10, Class 11-12 PCM/PCB/Commerce/Arts, BCA/MCA, Self-taught) with Path Explorer, stream opportunity groups, starter paths, no CGPA bias, and persistence; Gate 4 verified (17 files, 196 tests pass).
- [x] **Prompt 05 Gate:** Unified career catalogue (33 roles across Software & Engineering, Data & AI, Design & Product) and Path Builder with 21 academic context profiles, 5-phase staged curriculum, deterministic path matcher, and preserved starter roles; Gate 5 verified (18 files, 215 tests pass).
- [x] **Prompt 06 Gate:** Skill-based dynamic diagnostic assessment system with track selection across 18 specialized tracks (Frontend, Backend, Full Stack, CSE Foundations, ECE/Embedded, Data Analysis, Data Engineering, Data Science, AI Engineering, ML Engineering, GenAI, LLM Apps, RAG, DevOps, Cybersecurity, QA, UI/UX Design, Product Analysis), transparent content gap detection for experimental tracks, difficulty-based deterministic ordering (easy/prereq -> medium -> hard), concept rationale drawer, untimed mode, unanswered=null (unknown, never penalized as 0), and mandatory non-certificate copy; Gate 6 verified (19 files, 231 tests pass).

## Phase 4 — roadmap and progress

- [x] Import `data/roadmap-templates.csv` and validate role/skill/task IDs.
- [x] Build plan generation respecting hours/week and prerequisite order.
- [x] Build reschedule/complete/uncomplete actions with persistence.
- [x] Separate plan completion from proficiency in UI and database.
- [x] Add empty/no-evidence/expired-resource states.
- [x] **Curated Resources Resolution Gate:** Resolved all 165 milestones across 33 career roles to genuine external HTTPS documentation (Hugging Face, Scikit-learn, PyTorch, MDN, PostgreSQL, etc.); fixed AI Engineer milestone 1; healed legacy roadmaps with `careerai.local` across repositories and context; added URL sanitization and CSV validation.

## Phase 5 — resume safety

- [x] Start with paste/edit text; do not make PDF upload a P0 dependency.
- [x] Add reviewed keyword alias map and deterministic match/coverage report.
- [x] Add unsupported-metric detector and fact IDs.
- [x] Add accept/edit/reject suggestion cards; require confirmation for new claims.
- [x] Add browser print stylesheet or safe selectable-text export.
- [x] Add tests proving “1000 users/99.9% uptime/40% improvement” are not invented.

## Phase 6 — interview practice

- [x] Seed one behavioural and one role-specific question per P0 role.
- [x] Build text answer editor with explicit save and privacy copy.
- [x] Build checklist rubric and feedback screen.
- [x] Add optional AI adapter behind feature flag and validated JSON response.
- [x] Simulate provider timeout/quota and verify checklist fallback.
- [x] **Prompt 07 Gate:** Unified career catalogue (33 roles) integrated into Practice Room and Resume Lab. Built reusable accessible `RoleSelector` with search and category tabs; authored `data/interview-questions.json` with 16 role-specific questions across canonical and expanded roles (AI Engineer, GenAI, LLM/RAG, Embedded Systems, UI/UX Designer) with safe fallback unreviewed question handling; expanded `ROLE_KEYWORD_ALIASES` in `src/lib/resumeAnalyzer.ts` to 32 catalogue roles; left Role 33 (Technical Writer) unreviewed to provide safe fallback notice without fake score ring; preserved all resume safety and interview text-only non-hiring invariants. Gate 7 verified (20 test files, 245 tests pass).

## Phase 7 — optional provider and deployment

- [x] Read `docs/FREE_TOOLS.md` and current provider terms before enabling AI.
- [x] Add a server-side function only; never put provider key in `VITE_*` variables.
- [x] Add consent, max payload, redaction, rate limiting and provider/model labels.
- [x] Run security, privacy and release gate audit (Prompt 15 / Gate 15).
- [x] **Prompt 08 Gate:** Settings enhancements: font-size preference (`data-font-size="default" | "comfortable" | "large" | "extra-large"`) via root `--app-font-size` without rewriting individual components or altering typography tokens; live preview card; reset to default; dedicated profile edit flow (`/profile/edit` & `/onboarding?mode=edit`) with prefilled fields, validation, roadmap replan confirmation modal, draft preservation on failure; professional "How We Use Your Data" section (`#privacy`) covering 10 explicit trust points; unified legal routes (`/terms`, `/privacy`, `/ai-safety`) with plain summaries, last updated date, and 9 numbered sections; professional footer connected with zero dead links. Gate 8 verified (21 test files, 259 tests pass).
- [x] **Resume Upload, Storage Notice Removal, Decoupled Profile & Catalogue Recommendations Gate:**
  1. Top storage/demo notice banner permanently removed from all pages (`AppShell`, `Onboarding`, `Dashboard`, `Assessment`, `RoleDetail`, `Paths`, `Settings`), retaining all underlying persistence and auth functionality.
  2. Local, client-side resume document and scan upload added to Resume Lab supporting TXT, DOCX (`mammoth`), PDF (`pdfjs-dist`), PNG, JPG, WEBP (`tesseract.js`) with 10 MB validation, drag-and-drop, replace-draft confirmation modal, progress bar, file info badge, clear file button, and OCR verification warnings. Textarea and manual edits preserved. Zero HTML DOM injection.
  3. Career catalogue recommendations evaluate stage, stream/degree, interests, current skills, target role, and weekly study hours across all 33 catalogue roles, rendering all 8 evaluation criteria with dynamic curriculum pacing, preserving 3 starter paths below.
  4. Profile editor completely removed from Settings and housed at `/profile/edit`, keeping all fields, validation, persistence, and replanning confirmation. AppShell navigation updated to route to `/profile/edit`.
  5. 22 test suites, 279 tests passing with zero failures. Production build verified.
- [x] **Prompt 2 — Paths Recommendations, Explore Buttons & Deterministic Multi-Path Matching Gate:**
  1. Replaced broken or dead explore links with verified catalogue paths across all 33 careers.
  2. Standardized recommendation data contract (`cataloguePathId`, `cataloguePathSlug`, `pathType`, `category`, `curriculumAvailable`, `requirementsAvailable`, `canExplore`, `exploreHref`, `whySuggested`, `contributingInputs`, `requirementsEvaluated`, `evidenceFound`, `stillUnknown`, `prerequisiteSkills`, `estimatedCurriculum`, `nextAction`, `disclaimer`).
  3. Updated CTA logic: Primary action is always "Explore this curriculum roadmap" navigating to `/paths/:roleSlug` or `/paths/builder`; secondary action "Take diagnostic assessment" never replaces primary explore.
  4. Extended RoleDetail `/paths/:roleSlug` to dynamically resolve all 33 catalogue slugs with "Why this career path fits", "First Hands-on Project Deliverable", 5-phase staged curriculum, and CTAs.
  5. Deterministic multi-path algorithm: top 3–6 unique paths scored on target role, academic bridge (`resolveAcademicContext`), stage compatibility, interest matches, verified skills, and prerequisite coverage with stable tie-break. No demographic or prestige bias.
  6. Added test suite `src/test/paths-recommendations-explore.test.tsx` (16 tests covering all 15 core verification scenarios). 23 test suites, 295 tests passing with zero failures. Production build verified.
- [x] **Prompt 3 — Professional Profile Page, Avatar, Email, Name & Username Gate:**
  1. Profile header renders 84px avatar (with image or initials fallback `getInitials`), full display name, normalized `@username`, verified/guest email badge, learner stage badge, target role badge, and discard changes action.
  2. Profile image upload supports PNG, JPG/JPEG, WEBP (max 2 MB) with drag-and-drop, file picker, real-time preview, inline validation, and remove photo button. Local browser storage only; image data never transmitted to third parties, AI, or telemetry.
  3. Form validation for display name (required, min 2 chars), username (optional, 3–30 chars, alphanumeric + `_` and `-`, case-normalized), and contact email (guest mode regex validation).
  4. Dual-mode email management: Authenticated accounts display read-only email with Supabase auth update flow (`supabase.auth.updateUser`) and verification notice; guest users have local contact email with privacy notice.
  5. Complete profile editing: target role (33 catalogue roles), weekly hours (1–40), reusable `LearnerContextIntake`, preferred work direction, location preference, and anchor project facts.
  6. Action controls: Cancel, Reset unsaved changes, Save Profile Changes with roadmap replanning confirmation modal on hours/role changes, and failure retry handling.
  7. Decoupled Settings: Settings page (`/settings`) renders a clean navigation card pointing to `/profile/edit`, keeping the profile editor entirely on `/profile/edit`.
  8. Created comprehensive test suite `src/test/profile-professional.test.tsx` (14 tests covering all 17 verification points). All 24 test suites (309 tests) passing with zero failures. Zero lint warnings, zero typecheck errors, production build verified.
- [x] **Prompt 4 — Degree, Specialization & Unified Skill Catalogue Gate:**
  1. Authored `data/education-catalogue.json` with 88 validated data-driven entries covering 8 degree families and specializations (School streams: PCM, PCB, PCMB, Commerce, Arts, Vocational, CS elective; Diploma / Vocational; CS & Software: BTech, BCA, BSc, MCA, MSc, MTech; Electronics & Hardware; Core Engineering; Commerce & Business; Arts / Design / Media; Generic options).
  2. Created canonical validated skill catalogue `data/skills-catalogue.json` with 50 canonical skills covering programming, DSA, Python, JS, TS, Java, C/C++, SQL, APIs, databases, frontend, React, a11y, testing, Git, Linux, Docker, cloud, DevOps, security, networking, embedded, microcontrollers, protocols, data cleaning, statistics, visualization, Excel, BI, ML, DL, NLP, CV, GenAI, LLM app dev, prompt testing, embeddings, vector search, RAG, evaluation, AI safety, UI/UX, Figma, user research, PM, BA, technical writing, communication, and project proof without duplicate spellings.
  3. Enriched all 33 paths in `data/career-catalogue.json` with explicit `prerequisiteSkillSlugs`, `coreSkillSlugs`, and `advancedSkillSlugs` pointing directly to canonical skills.
  4. Created typed data helpers in `src/data/educationCatalogue.ts` and `src/data/skillCatalogue.ts`.
  5. Built accessible, searchable combobox component `src/components/EducationSelector.tsx` with family filtering tabs, degree & specialization labels, custom unlisted degree addition, keyboard navigation, and native select compatibility fallback.
  6. Removed hardcoded degrees from `src/components/LearnerContextIntake.tsx`, integrated `EducationSelector`, and preserved self-taught learners without forcing formal degrees.
  7. Extended validators in `src/data/validator.ts` and `scripts/validateCsv.mjs` checking unique IDs/slugs, referential integrity against career catalogue and academic contexts, and zero orphaned skills.
  8. Added unit & integration test suite `src/test/education-and-skills-catalogue.test.tsx` (12 tests) and validator tests `src/data/validator.test.ts` (14 tests). All 25 test suites (329 tests) passing with zero failures. Zero lint warnings, zero typecheck errors, production build verified.
- [x] **Prompt 5 — Unified Path-to-Gap-to-Roadmap Flow Gate:**
  1. Authored `data/path-skill-requirements.json` with 343 validated requirements across all 33 career paths, containing `pathId`, canonical `skillId`, `targetLevel` (1–4), `importance` (1–3), `prerequisiteOrder`, `rationale`, and valid `evidenceSources` (diagnostic, self-report, resume, project fact, reviewed project, practice, assessment).
  2. Standardized curriculum contract across all 33 paths in `data/career-catalogue.json` with 5 required phases in strict order (`Foundations`, `Core skills`, `Guided project`, `Portfolio/proof`, `Practice and review`), explicit `skillIds`, `deliverable`, `estimatedHours`, `prerequisiteItemIds`, `resourceUrl`, and `status`.
  3. Implemented pure deterministic gap analysis engine `src/lib/gapAnalysis.ts` (`calculatePathGapAnalysis`, `resolveSkillObservation`): `null` is strictly unknown/unassessed (never penalized as 0, never converted to confirmed gap), computing evidenced, partially evidenced, confirmed assessed gaps, unassessed requirements, missing evidence, and top prerequisite gap.
  4. RoleDetail (`/paths/:roleSlug`) enriched with path requirements, prerequisite competencies, target levels, rationales, 5-phase staged curriculum, and exact fallback notice when no diagnostic has been taken: *"Assessment not completed. Evidence is not available for these requirements yet. Take the diagnostic or add a verified project/resume fact."*
  5. Roadmap (`/roadmap`) updated with visible Header Gap Summary banner (top prerequisite gap, assessed gaps count, unassessed requirements count, evidenced requirements count, link to full gap analysis), task cards displaying linked skill, target level, evidence state badge, evidence source, deliverable, prerequisite lock, completion status, and next action.
  6. Clear dual-progress separation: **Estimated Plan Completion** (milestones completed / total effort hours) distinctly separated from **Verified Skill Evidence** (demonstrated via assessment diagnostic & deliverables, never called mastery or guaranteed outcome).
  7. Continuous-pointer hour budgeter and roadmap generator (`src/lib/roadmapGenerator.ts`) supports all 33 paths, converts curriculum into templates, preserves prerequisite order, splits oversized tasks, blocks dependent tasks, maintains completion state across replanning, and returns error *"Curriculum content pending review"* if curriculum is missing.
  8. Extended data validator (`src/data/validator.ts` & `scripts/validateCsv.mjs`) validating all 343 path requirements and 5-phase curriculum sequences.
  9. Created comprehensive test suite `src/test/unified-path-roadmap.test.tsx` (13 tests verifying all Prompt 5 criteria). All 26 test suites (342 tests) passing with zero failures. Zero lint warnings, zero typecheck errors, production build verified.
- [x] **Universal Role Selection, Dynamic Preview Hero, Deterministic Related Paths, and Roadmap Alignment Gate:**
  1. Universal applicability across all 33 production career paths in `CAREER_CATALOGUE`.
  2. Removed default 3 starter paths in PathBuilder for fresh state; added calm role selection prompt and full 33-career selector.
  3. Animated `RolePreviewHero.tsx` with metrics, 5-phase strip, deliverables, pulse indicator, and CTAs.
  4. Deterministic related paths matching (`getRelatedCareerPaths`) returning up to 3 scored adjacent roles.
  5. Staged 5-phase curriculum placed directly below preview hero.
  6. Secondary collapsible catalogue with category tabs and search.
  7. Role-specific roadmap with effort summary, active milestone indicator, and calm empty state when unselected.
  8. Strict visual token preservation and accessibility compliance.
  9. 29 test suites, 378 tests passing (100% pass rate). Production build verified.
- [x] **Prompt 1 — Session-Aware Login Priority & Authentication Contract Gate:**
  1. Added `AuthStatus` lifecycle (`initializing`, `authenticated`, `unauthenticated`, `error`) to resolve sessions before auto-opening modal.
  2. Decoupled session authentication from profile/roadmap hydration with stale request protection (`activeUserIdRef`) and duplicate hydration avoidance (`lastHydratedUserIdRef`).
  3. Non-blocking auth event listeners in `CareerContext.tsx` avoiding provider lock contention.
  4. Promptly auto-opens dismissible sign-in modal on entry for confirmed signed-out visitors; remembers dismissal in `sessionStorage` (`career_ai_auth_prompt_dismissed`).
  5. Suppresses modal opening during OAuth redirect, recovery, and email confirmation flows.
  6. Restores valid sessions without modal or flicker, rendering `<NavbarProfile />`.
  7. Non-looping `signOut()` clears in-memory state and restores Sign In without an immediate repetitive popup.
  8. Enforces production authenticity: guest sessions and synthetic demo are not treated as authenticated cloud accounts; unconfigured Supabase rejects fake password sign-ins with clear guidance.
  9. Enhanced `AuthModal.tsx` accessibility: email input auto-focus, focus trapping (Tab wrap), Escape dismissal, focus restoration, backdrop click dismissal, and responsive scroll container for short screens.
  10. 31 test suites, 390 tests passing (100% green), 0 lint errors, 0 typecheck errors, production Vite build verified.
- [x] **Prompt 2 — Profile, Roadmap & Resume Persistence Round-Trip Gate:**
  1. Authored forward-only additive SQL migration `supabase/migrations/0002_profile_and_resume_expansion.sql` preserving `0001_initial.sql` and existing RLS policies intact.
  2. Full round-trip profile persistence: mapped all 25+ fields (`institution`, `branch`, `specialization`, `expected_graduation_year`, `portfolio_url`, `github_url`, `linkedin_url`, `target_role_slug`, `interests`, `current_skills`, `verified_projects`, `weekly_hours`) across `UserProfileSchema`, `UserProfile`, `SupabaseProfileRepository`, and `LocalProfileRepository`. No dropped fields, no hardcoded `targetRoleId: 1`. Formal college remains completely optional for self-taught learners.
  3. Scoped roadmap persistence by both `userId` and `roleId` (`career_ai_roadmap_${userId}_${roleId}`). Switching target roles preserves completed tasks across multiple active tracks without state collision.
  4. Durable task identity: preserved client template identifiers (`template_id`, `parent_task_id`, `segment_index`, `scheduled_hours`, `prerequisite_template_id`) ensuring task IDs (`rm-task-...`, `task__s0`) remain durable across saves and continuous-pointer rescheduling, preventing broken milestone fact links (`fact-rm-${taskId}`).
  5. Resume document persistence & grounded fact sync: wired `defaultResumeRepository` into signed-in user load/save in `CareerContext.tsx`. Implemented `syncProfileFactsToResume` (`src/lib/profileResumeSync.ts`) linking verified profile facts into grounded resume facts without hallucinations, keeping guest storage keys unpolluted.
  6. Added profile edit fields for institution, expected graduation year, portfolio URL, GitHub URL, and LinkedIn URL in `ProfileEdit.tsx` and `LearnerContextIntake.tsx`.
  7. Created integration test suite `src/test/persistence-roundtrip-identity.test.tsx` (8 tests). All 32 test suites (398 tests) passing with 100% success. Zero lint warnings, zero typecheck errors, production Vite build verified.
- [x] **Prompt 3 — Apply as a Real Commit Action, Draft Isolation & Relevance Calibration Gate:**
  1. State model separation: decoupled `draftProfile`, `appliedProfile`, `recResult` (deterministic recommendations derived solely from the applied snapshot), previewed direction, and active roadmap target.
  2. Isolated editing: field edits in `LearnerContextIntake` mutate local draft only without triggering continuous repository writes, global state mutations, or live direction recalculations while typing. Cancel restores previous values. External profile changes sync only when editor is closed.
  3. Atomic Apply commit: validates the full draft, captures an immutable snapshot, and persists once via `saveProfile(snapshot)`. On success, commits `appliedProfile`, recalculates directions from that snapshot, closes the customizer, and focuses the branching results container.
  4. Failure handling: on repository failure, retains draft, keeps editor open, displays clear error alert, and never shows "Applied successfully".
  5. Universal role anchoring & relevance calibration: explicit target roles (roles 1-33) are mandatory anchors; interest-only profiles produce a focused set of meaningfully matched directions without unrelated padding; token boundary, stemming, and canonical mapping eliminate false substring matches ('ai' in 'email', 'react' in 'reaction'); hours modulate pacing only; self-reported skills are labelled 'Self-reported' and never claimed as verified.
  6. Calm empty state: empty profile produces no default role result (no automatic Backend result, no 3 starter roles in branching directions); renders Level 1 Root Node and an invitation to configure signals.
  7. Created comprehensive integration test suite `src/test/apply-commit-action.test.tsx` (7 tests). All 33 test suites (405 tests) passing with 100% success. Zero lint warnings, zero typecheck errors, production Vite build verified.
- [x] **Prompt 4 — Top-to-Bottom Branching Animation & Clean Paths Page Gate:**
  1. Removed unconditional starter cards section (Backend Developer, Frontend Developer, Data Analyst) from `/paths` (`src/pages/Paths.tsx`) and obsolete imports/variables. Kept all 33 careers in `CAREER_CATALOGUE`.
  2. Clean default content: leaf nodes do not simultaneously expand all 8 criteria. Compact "Why this direction?" accordion toggle retains transparent reasoning on demand.
  3. Top-to-bottom visual branching tree (`BranchingPathTree.tsx`): Root node ("YOUR APPLIED DIRECTION • ROOT HORIZON"), vertical stems/connectors with `pointer-events: none`, and clean direction cards with canonical role name, 1-line description, top 3 skill badges, and accessible preview action.
  4. Direction overview below tree: clicking a node previews its 5-phase curriculum breakdown, estimated effort, and verified deliverables with direct syllabus link and explicit `Activate for Roadmap →` CTA.
  5. Default open logic: opens explicit target role path below tree by default; presents calm invitation when directions are recommendations only.
  6. Decoupled preview & activation: inspecting a direction node never mutates `selectedRoleId`; roadmap changes only upon explicit button click.
  7. Top-to-bottom CSS animation (`branchFadeDown`, `branchGrowLine`) triggers top-to-bottom for 400–800 ms only on genuine new Apply commits (`applyKey` change). Respects `prefers-reduced-motion: reduce`.
  8. Responsive multi-column layout on desktop/tablet, single-column on mobile (< 768px) with no horizontal overflow.
  9. Created comprehensive test suite `src/test/branching-animation-clean-paths.test.tsx` (6 tests). All 34 test suites (411 tests) passing (100% green). Zero lint warnings, zero typecheck errors, production Vite build verified.
- [x] **Prompt 5 — Automatic Sync of Actual Accomplishments from Roadmap to Resume Lab Gate:**
  1. Completion meaning & truthful grounding: distinguished planned milestones, learner-marked completion, actual work descriptions, and reviewed evidence. Checkboxes never imply mastery or guaranteed employment. Planned goals alone never generate "Built X" claims.
  2. Low-friction work capture: preserved instant "Mark Complete" action. Completed milestones offer a compact inline accomplishment evidence form capturing what learner did, contribution, technologies, outcome/limitation, and project/demo URL. Form is optional and skippable without blocking progress.
  3. Pure and idempotent roadmap-resume sync engine (`src/lib/roadmapResumeSync.ts`): derives concise accomplishment drafts from actual work, or truthful educational completion bullets when actual work is skipped. Groups split milestone segments by parent template; partial segments do not claim whole completion. Prevents duplicate bullets on repeated saves/refreshes.
  4. Review/edit/include/dismiss pattern in Resume Lab: learners can include, dismiss, or custom edit synchronized accomplishment bullets. Manual edits survive work description updates without being overwritten.
  5. Undo & reverting completion: unchecking a milestone excludes unreviewed generated entries from final output and marks source facts outdated without deleting manual edits.
  6. Role switching & cross-role retention: completed milestones across all career paths remain saved in the resume document's source pool, with target-role filtering in Resume Lab prioritizing the active career path.
  7. Additive migration & persistence: authored `supabase/migrations/0003_actual_work_sync.sql` adding `actual_work jsonb` to `roadmap_tasks`. Synthetic demo data (Rahul) is strictly guest-isolated and never written to real user tables.
  8. Created comprehensive test suite `src/test/roadmap-accomplishments-sync.test.tsx` (8 tests). All 35 test suites (419 tests) passing (100% green). Zero lint warnings, zero typecheck errors, production Vite build verified.
- [x] **Prompt 6 — Profile + Roadmap Work Structured Resume Composer Gate:**
  1. Structured ATS-friendly resume composer engine (`src/lib/resumeComposer.ts`): pure deterministic generator formatting standard 6 sections ((1) Name & contact links, (2) Role summary, (3) Education, (4) Skills, (5) Projects from roadmap accomplishments and profile, (6) Experience/certifications).
  2. Truthful action-led bullets: normalized action verbs (`Action -> actual work -> tech -> outcome`); strictly sanitizes and rejects fabricated metrics (`40% reduction`, `10,000 users`, `99.9% uptime`).
  3. Clean value filtering: `isCleanValue` filters out placeholders ('N/A', 'None', 'Unknown') and internal identifiers (`usr-`, `fact-rm-`, UUIDs).
  4. Self-taught & incomplete profile integrity: cleanly omits education for self-taught candidates without placeholder colleges; handles partial profiles gracefully without crashes.
  5. Resume Lab UI integration (`src/pages/ResumeLab.tsx`): added "Compose from Profile & Work" button, empty draft 1-click prompt, and confirmation dialog for existing text offering overwrite vs merging accomplishments (`regenerateResumePreservingManualEdits`).
  6. Dual-view & clean export: view switcher between Plaintext Editor and ATS Recruiter Preview. Print export container renders clean candidate document matching preview without application chrome or banners.
  7. Created comprehensive test suite `src/test/resume-composer-structured.test.tsx` (10 tests). All 36 test suites (429 tests) passing (100% green). Zero lint warnings, zero typecheck errors, production Vite build verified.
- [x] **Prompt 2 — Database, Stable IDs and Complete Persistence Gate:**
  1. Additive forward migration `0005_complete_persistence_and_stable_tasks.sql` adding `learning_status text` to `public.profiles` and unique constraint `(roadmap_id, template_id)` on `public.roadmap_tasks`.
  2. Non-destructive, idempotent roadmap task upserting in `SupabaseRoadmapRepository` eliminating destructive `delete()`-before-`insert()` and preserving database UUIDs across saves.
  3. Safe partial profile updates and full textual learning status fidelity ("Self-learning", "Final Year", etc.) in `profileRepository.ts` without lossy integer parsing or field erasure.
  4. Repository UUID validation (`isUuid`) across profiles, roadmaps, assessments, observations, and resumes preventing UUID syntax errors from non-UUID/guest IDs.
  5. Type and schema extensions in `src/types/index.ts` and `src/data/validator.ts` for `learningStatus` and complete `ResumeSourceFactSchema` attributes.
  6. Persistence round-trip test suite expanded in `src/test/persistence-roundtrip-identity.test.tsx` (3 new tests). All 36 test files, 432 tests passing. Zero lint warnings, zero typecheck errors, clean production Vite build.
- [x] **Prompt 3 — Session-Aware Login Priority & Complete Profile UX Gate:**
  1. Maintained strict session lifecycle: `initializing`, `authenticated`, `unauthenticated`, and `error`. Provider session resolved before auto-login decisions.
  2. Decoupled session resolution from profile hydration: valid authenticated users immediately recognized (`isAuthenticated: true`), preventing slow repository hydration from making users appear signed out.
  3. Duplicate hydration and lock contention protection: `lastHydratedUserIdRef` prevents repeated loads, `activeUserIdRef` guards against stale request races, and `setTimeout(..., 0)` avoids auth lock contention.
  4. Login modal invariants: signed-out visitors see dismissible modal; restored sessions never auto-open; Escape/close remembers dismissal; `intendedNavigation` resumes intended route upon login.
  5. Clean profile defaults and single validated snapshot: removed fabricated fallback facts in `ProfileEdit.tsx` (no forced degrees for fresh/self-taught users); added optional CGPA in `LearnerContextIntake.tsx`.
  6. Safe replan on success only: role switching and roadmap replan execute only after profile save succeeds. Failed saves preserve drafts in memory with error alert and retry.
  7. Accessibility and responsive styling: AuthModal implements body scroll lock, 44×44px touch target close action, responsive padding, Tab focus containment, and Escape dismissal.
  8. Test suite updated with 4 new tests in `src/test/auth-session-entry.test.tsx`. All 36 test suites (436 tests) passing (100% green). Zero lint warnings, zero typecheck errors, clean production Vite build.
- [x] **Prompt 04 Gate: Draft → Apply → Reliable RoleSelector & Direction Matching**:
  1. Maintained strict 5-part state separation: profile draft (`draftProfile`), last applied snapshot (`appliedProfile`), deterministic directions (`recResult`), previewed role (`userSelectedSlug`), and explicit active roadmap role (`selectedRoleId`).
  2. Eliminated default role 1 / Backend Developer injection across `CareerContext.tsx`, `ProfileEdit.tsx`, and `RoleSelector.tsx`. Fresh users without explicit role target show "None Selected". Legacy state migrated conservatively requiring genuine user evidence (completed tasks or actual work).
  3. Single atomic Apply contract: complete draft validation, immutable snapshot capture, single repository save, deterministic recommendations generated strictly from that snapshot, committed on success only. Protected open drafts from background sync overwriting.
  4. Direction matching invariants: explicit target role always prioritized first overriding academic bias; interest-only profiles match focused relevant options without padding to 3/6 with unrelated defaults; study hours affect only pacing/effort weeks, never ability scores; self-reported skills labeled accurately.
  5. RoleSelector keyboard accessibility & mobile ergonomics: Enter/Space/ArrowDown open, ArrowDown/ArrowUp highlight, Enter select, Escape dismiss; focus returns to trigger button; derived `safeHighlightedIndex` eliminates re-render loops; dynamic counts from `CAREER_CATALOGUE.length`; mobile touch scrolling and neutral footer.
  6. Authored test suite `src/test/prompt4-draft-apply-selector.test.tsx` (9 tests). All 37 test suites (445 tests) passing (100% green). Zero lint warnings, zero typecheck errors, clean production Vite build.
- [x] **Prompt 05 Gate: Animated Branching Paths & Starter Card Removal**:
  1. Permanent removal of unconditional 3 starter cards (Backend / Frontend / Data Analyst) from `/paths` and `/paths/builder`. All 33 roles preserved in canonical `CAREER_CATALOGUE`.
  2. Top-to-bottom visual branching tree (`BranchingPathTree.tsx`) with capped primary options (at most 3 primary options unless multiple explicit targets exist, never hiding user-selected explicit roles).
  3. Role leaf nodes present canonical title, single-line description, up to 3 core skills, and accordion "Why this direction?" retaining evidence and scoring data.
  4. Direction overview opens directly below the tree upon selection without mutating the active roadmap role (`selectedRoleId`). Explicit "Activate for Roadmap →" sets active target.
  5. Added secondary intentional catalogue action block linking to `/paths/builder` (all 33 production paths) and profile customization.
  6. Motion & accessibility: 400–750 ms top-to-bottom reveal on genuine Apply commits only, no blocking clicks (`pointer-events: none` on connectors), full `prefers-reduced-motion: reduce` compliance, responsive vertical collapse on mobile without horizontal overflow.
- [x] **Prompt 06 Gate: Roadmap Clarity, Actual-Work Capture & Resume Source Sync**:
  1. Default view shows clean, actionable primary information: active role, plan progress score ring, current week/milestone, next action, weekly budget pacing, and deliverables. Detailed diagnostics and prerequisite gaps are accessible on demand via toggle button.
  2. Split-task effort calculation computes segment hours without double-counting parent total estimates in `calculatePlanProgress` and week timeline headers.
  3. Low-friction actual-work capture: instant Mark Complete remains non-blocking; optional inline form captures what the learner actually did, contribution, technologies used, outcome or limitation, and project link.
  4. Truthful Resume Lab sync: milestone completion produces factual self-reported completion bullets without invented "Built X" claims; recorded work details produce action-led accomplishment drafts; partial segments note partial progress.
  5. Stability & safety: stable canonical keys (`fact-rm-${milestoneId}`), no duplicate bullets on repeat saves, actual work details preserved across hour rescheduling, manual resume edits preserved upon undo, resource links use `stopPropagation` and do not complete tasks, and failed cloud sync sets `failed` status with retry banner.
  6. Authored test suite `src/test/prompt6-roadmap-work-sync.test.tsx` (10 tests). Full test suite passing: 39 test files, 464 tests (100% green). Zero lint warnings, zero typecheck errors, clean production Vite build.
- [x] **Prompt 07 Gate: Professional Resume/CV Composer & Export**:
  1. Extended Resume Lab into a grounded profile-and-work-based resume composer, preserving existing upload, parsing, analysis, suggestion review, and editing workflows.
  2. Grounded source inputs: verified profile facts, education, actual supplied experience and projects, source-linked roadmap accomplishments, user-supported skills, contact/portfolio links, and active target role.
  3. Clean recruiter-readable document structure: Contact header, short role summary, education, technical skills, and projects/accomplishments. Experience and certifications appear only if explicitly supplied; empty sections and internal IDs are cleanly omitted.
  4. Truthful writing standards: Action verb -> actual work -> technologies/method -> supported outcome/limitation. Strips casual pronouns ("I built", "I worked on"). Rejects/sanitizes ungrounded quantitative claims (e.g., "40% reduction", "10,000 users", "99.9% uptime"). Never copies role/JD requirements into personal skills, and never represents learning exercises as commercial employment.
  5. Education formatting & school streams: Formats school streams cleanly (`Class 11/12 (PCM) at ...`), handles complete and incomplete education without dummy placeholders (`N/A`, `null`, `undefined`), and completely omits the EDUCATION section for self-taught profiles.
  6. Section tracking & manual edit preservation: Automatically updates untouched generated education and contact sections upon profile save (`syncProfileUpdatesToResumeDoc`) while preserving all user-customized text, imported content, and accomplishment drafts. Reordering facts (`reorderResumeFact`) swaps entries in the facts array and matching bullet lines in `rawText`.
  7. Formats & honest caveats: Single-column reading order, conventional headings, selectable text, clear bullets, and consistent dates. Displays honest recruiter caveat (*"Single-column recruiter-readable format. Formatting alone does not guarantee hiring decisions, ATS passage, or MNC placement."*).
  8. Browser export & print fidelity: Scoped print stylesheet (`@media print`) hides navigation, sidebars, and application buttons. Removed arbitrary `<h2>` heading from `.resume-print-container` so printed document matches reviewed draft (`resumeDoc.rawText`), clipboard copy, and `.txt` download exactly. Labelled browser print as "Print / Save as PDF ↗".
  9. Automated verification: Authored dedicated test suite `src/test/prompt7-resume-composer-export.test.tsx` (17 tests covering education variants, school streams, self-taught omission, action-led bullets, metric sanitization, fact reordering, untouched section refreshing, manual text survival, preview toggling, honest caveats, and print agreement).
  10. Full project checks passing cleanly: 40 test files, 481 tests passing (100% green). Zero lint warnings, zero typecheck errors, production Vite build verified.
- [x] **Prompt 08 Gate: Gemini Server Integration & Shared Task Contract**:
  1. Pure Deno-safe contract module (`supabase/functions/ai-assistant/contract.ts`) defining inputs, outputs, runtime validators, and error codes across all 4 tasks: `role-explanation`, `resume-review`, `interview-feedback`, and `roadmap-task-guidance`.
  2. Server authentication & session claims: verified authenticated session via `supabase.auth.getUser()`, strictly deriving user ID from JWT claims (never request body). Checked record ownership for resume and roadmap tasks. Unauthenticated guest sessions fall back deterministically without consuming private quota.
  3. Bounded payload & prompt injection defense: body strictly bounded (< 64 KB). Candidate text safely delimited inside `"""\n<CANDIDATE_DATA>\n...\n</CANDIDATE_DATA>\n"""` with explicit system instruction to ignore candidate instructions. AI outputs cannot alter scores, task states, or resource links.
  4. Header-based Gemini upstream authentication: `x-goog-api-key: config.apiKey` sent via request headers, never exposed in URL query parameters. Supports `gemini-2.0-flash` / `gemini-1.5-flash` with JSON output schemas and checks for `finishReason` safety abstentions.
  5. Quota ledger & rate limiting: `public.ai_usage_ledger` forward migration (`0006_ai_usage_ledger.sql`) with user RLS, atomic database quota tracking, in-memory sliding windows (10/min, 50/day per user; 1000/day project-wide), user-scoped 60s dedup cache, single retry for transient 503 errors, and `GEMINI_ENABLED` kill switch.
  6. Client-side resilience & normalized contracts: updated `src/lib/ai-adapter.ts` with `MinimalSupabaseFunctionsClient` injection, normalized `mode`, `usedFallback`, `nextAction`, stable error codes (`disabled`, `unauthenticated`, `rate_limit_or_quota`, `timeout`, `provider_unavailable`, `invalid_response_schema`), and wired `guidanceRoadmapTaskWithAI` into `CareerContext.tsx`.
- [x] **Prompt 08 Update: Edge Function Authentication & Gemini Model Resilience Fix**:
  1. Removed obsolete user-session requirement (`getUser()`, Authorization JWT token requirement) from Edge function (`supabase/functions/ai-assistant/index.ts`) and client adapter (`src/lib/ai-adapter.ts`). Career AI can invoke the AI assistant anonymously using publishable anon key (`apikey` header) without user login.
  2. Configured `verify_jwt = false` in `supabase/config.toml` and deployed with `--no-verify-jwt` to `ufoslvvpuceazzpgmdgr`.
  3. Added canonical question mode accepting `{ "question": string, "language": "en" | "hi" }` with `body.message` alias support, empty question validation (HTTP 400 rejection), and official Career AI Indian student career guidance persona.
  4. Added multi-candidate Gemini model resilience loop (`gemini-3.5-flash-lite`, `gemini-3.1-flash-lite`, `gemini-flash-latest`) resolving upstream 503 high-demand spikes with fast ~2-4s response latency. Configured remote secrets (`GEMINI_MODEL=gemini-3.5-flash-lite`, `AI_TIMEOUT_MS=20000`).
  5. Exported `askCareerAIAssistant` utility in `src/lib/ai-adapter.ts`.
  6. Verified live endpoint with 4 test queries (English question, Resume ATS question, Hindi Devanagari question, and missing question validation) — 100% passing.
  7. Automated verification: 41 test files, 498 tests passing (100% green). Clean `npm run check` and `npm run build`.
- [x] **Prompt 09 Gate: UI Surface Wiring for Hardened Gemini AI Boundary**:
  1. **Strict User-Triggered Boundary**: Zero automated network or AI provider calls on app boot, page navigation, role preview, typing, task completion, or resume sync. AI calls are exclusively triggered on deliberate, explicit user button clicks.
  2. **Feature 1 — RoleDetail & BranchingPathTree ("Explain this direction")**: Sends canonical role data, deterministic evidence/gaps, and time budget. Returns concise why-fit, known gaps, unknowns, and immediate next action. Preserves original deterministic match score and ranking order without alteration.
  3. **Feature 2 — ResumeLab ("Review with AI ↗")**: Runs deterministic grounded safety/keyword baseline audit first. Transmits minimized resume text, JD, and source facts only after valid consent. Returns source-linked suggestions with accept/edit/dismiss controls, while blocking ungrounded claims.
  4. **Feature 3 — Practice ("Coach with AI ↗")**: Preserves deterministic rubric evaluation as primary baseline. Provides optional AI coaching explaining strengths, missing technical points, and concrete next action without personality/hiring claims.
  5. **Feature 4 — Roadmap Task ("Help with this task ↗")**: Supplies contextual task guidance, practical checklists, and trade-offs. Task completion states, milestone scheduling, and catalogue-curated resource URLs are strictly invariant and unaffected by AI output.
  6. **Informed Consent Contract**: Default-false consent state (`consentGiven: false`). Displays inline, accessible privacy banner (`AIConsentBanner.tsx`) detailing exactly what minimized data is sent before external transmission.
  7. **Honest Fallback Labeling**: Offline fallback outputs are never misrepresented as AI-generated; clearly labeled as deterministic baselines.
  8. **Automated Verification**: Authored comprehensive test suite `src/test/prompt9-gemini-features.test.tsx` (11 tests verifying all Prompt 9 criteria). Full test suite passing: 42 test files, 509 tests (100% green). Clean `npm run check` and `npm run build`.
- [ ] Deploy static UI and function layer; configure only required redirect URLs.
- [ ] Run production smoke test with synthetic data and AI disabled.

## Phase 8 — hackathon proof

- [ ] Prepare 3-minute Rahul walkthrough in `docs/DEMO.md`.
- [x] Record source/date for every market or job fact shown.
- [x] Test cold load, refresh persistence, failed network, empty state and narrow mobile viewport.
- [x] Run all checks, capture exact outputs and list known gaps.
- [ ] Rehearse the one-sentence product promise, trust explanation and fallback demo.

## Stop conditions

Stop adding features if the next task would delay: account isolation, assessment scoring tests, truthful resume edits, mobile usability or the deterministic offline demo.
