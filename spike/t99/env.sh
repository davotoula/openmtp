# Sourced by the kit's scripts. Override either variable before running.
#   T99_ROOT  the spike worktree (default: the git checkout this kit lives in)
#   T99_WORK  scratch for profiles, logs and saved kernels (default: outside the repo,
#             because ESLint walks up into the repo's config otherwise; see openmtp-bbq)
KIT_DIR=${0:A:h}
: ${T99_ROOT:=$(git -C "$KIT_DIR" rev-parse --show-toplevel)}
: ${T99_WORK:=${TMPDIR:-/tmp}/t99-sitting}
export T99_ROOT T99_WORK KIT_DIR
mkdir -p "$T99_WORK"
