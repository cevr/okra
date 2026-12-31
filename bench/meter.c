// Runs one command once and prints one JSON line: what the kernel counted for that process alone
// (not its children), read from its zombie before it is reaped, as /usr/bin/time -l does. The
// command's input is the file STDIN and its output goes to /dev/null. macOS only.
//   meter STDIN COMMAND [ARG...]
#include <fcntl.h>
#include <libproc.h>
#include <mach/mach_time.h>
#include <spawn.h>
#include <stdio.h>
#include <sys/resource.h>
#include <sys/wait.h>
#include <time.h>
#include <unistd.h>

extern char **environ;

int main(int argc, char **argv) {
  if (argc < 3) return 2;
  mach_timebase_info_data_t base;
  mach_timebase_info(&base);
  posix_spawn_file_actions_t files;
  posix_spawn_file_actions_init(&files);
  posix_spawn_file_actions_addopen(&files, 0, argv[1], O_RDONLY, 0);
  posix_spawn_file_actions_addopen(&files, 1, "/dev/null", O_WRONLY, 0);
  posix_spawn_file_actions_addopen(&files, 2, "/dev/null", O_WRONLY, 0);
  pid_t pid;
  uint64_t start = clock_gettime_nsec_np(CLOCK_MONOTONIC_RAW);
  if (posix_spawn(&pid, argv[2], &files, NULL, argv + 2, environ) != 0) return 1;
  siginfo_t info;
  if (waitid(P_PID, (id_t)pid, &info, WEXITED | WNOWAIT) != 0) return 1;
  uint64_t end = clock_gettime_nsec_np(CLOCK_MONOTONIC_RAW);
  struct rusage_info_v4 seen;
  if (proc_pid_rusage(pid, RUSAGE_INFO_V4, (rusage_info_t *)&seen) != 0) return 1;
  int status;
  if (waitpid(pid, &status, 0) != pid || !WIFEXITED(status)) return 1;
  printf("{\"exit\":%d,\"instructions\":%llu,\"peak\":%llu,\"cpu_us\":%llu,\"wall_us\":%llu}\n",
         WEXITSTATUS(status), seen.ri_instructions, seen.ri_lifetime_max_phys_footprint,
         (seen.ri_user_time + seen.ri_system_time) * base.numer / base.denom / 1000,
         (end - start) / 1000);
  return 0;
}
