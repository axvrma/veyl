#include "AtomicFrames.h"
#include <stdatomic.h>
uint64_t sv_sequence_load(void *base) { return atomic_load_explicit((_Atomic uint64_t *)((char *)base + 24), memory_order_acquire); }
void sv_sequence_begin(void *base) { atomic_fetch_add_explicit((_Atomic uint64_t *)((char *)base + 24), 1, memory_order_acq_rel); }
void sv_sequence_end(void *base) { atomic_fetch_add_explicit((_Atomic uint64_t *)((char *)base + 24), 1, memory_order_release); }
#include <sys/mman.h>
#include <fcntl.h>
#include <sys/stat.h>
int sv_shm_open(const char *name, int create) { return shm_open(name, create ? O_CREAT | O_RDWR : O_RDONLY, S_IRUSR | S_IWUSR); }
uint32_t sv_current_slot(void *base) { return atomic_load_explicit((_Atomic uint32_t *)base, memory_order_acquire); }
void sv_publish_slot(void *base, uint32_t slot) { atomic_store_explicit((_Atomic uint32_t *)base, slot, memory_order_release); }
