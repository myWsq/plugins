#!/bin/sh
# Bootstrap the published marketplace, not the builder's working tree.
set -eu

die() {
  printf 'agy installation failed: %s\n' "$*" >&2
  exit 1
}

main() {
  for tool in git node agy; do
    command -v "$tool" >/dev/null 2>&1 || die "$tool is required on PATH"
  done
  node -e 'process.exit(Number(process.versions.node.split(".")[0]) >= 22 ? 0 : 1)' || die 'Node.js 22+ is required'

  repo=https://github.com/myWsq/plugins.git
  dir=${XDG_DATA_HOME:-"$HOME/.local/share"}/mywsq/plugins
  case "$dir" in /*) ;; *) die 'The data directory must be an absolute path' ;; esac
  unset GIT_DIR GIT_WORK_TREE GIT_INDEX_FILE GIT_COMMON_DIR
  export GIT_TERMINAL_PROMPT=0
  [ ! -L "$dir" ] || die "Refusing a symlink at $dir"
  if [ ! -e "$dir" ]; then
    git clone --depth 1 --branch main --single-branch "$repo" "$dir"
  else
    [ -d "$dir/.git" ] && [ -f "$dir/.generated-by-plugins-builder" ] &&
      [ "$(git -C "$dir" config --local --get remote.origin.url)" = "$repo" ] &&
      [ "$(git -C "$dir" symbolic-ref -q HEAD)" = refs/heads/main ] ||
      die "Expected a managed myWsq/plugins main checkout at $dir"
    changes=$(git -C "$dir" status --porcelain --untracked-files=all --ignored)
    [ -z "$changes" ] || die "Local changes in $dir; refusing to update"
    git -C "$dir" fetch --no-tags origin refs/heads/main
    git -C "$dir" merge-base --is-ancestor HEAD FETCH_HEAD || die "Cannot fast-forward $dir to published main"
    git -C "$dir" merge --ff-only FETCH_HEAD
  fi

  [ -f "$dir/.generated-by-plugins-builder" ] && [ -f "$dir/install-agy.mjs" ] &&
    [ ! -L "$dir/install-agy.mjs" ] || die "Missing published installer in $dir"
  exec node "$dir/install-agy.mjs" "$@"
}

# With curl | sh, wait for the complete function before doing any work.
main "$@"
