#include <stdint.h>
uint64_t sv_sequence_load(void *base);
void sv_sequence_begin(void *base);
void sv_sequence_end(void *base);
int sv_shm_open(const char *name, int create);
uint32_t sv_current_slot(void *base);
void sv_publish_slot(void *base, uint32_t slot);
