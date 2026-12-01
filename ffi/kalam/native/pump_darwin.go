package main

/*
#cgo LDFLAGS: -framework CoreFoundation
#include <CoreFoundation/CoreFoundation.h>
#include <pthread.h>

// t99 spike. go-mtpfs's ImageCaptureCore bridge dispatches framework work to
// the GCD main queue and blocks a worker until it runs. Electron's renderer
// (where kalam lives) does not drain the main queue on its own, so the JS
// thread calls this on a timer to run one non-blocking pass of the main run
// loop. Returns -1 off the main thread, else the CFRunLoopRunResult.
static int kalam_pump_main_run_loop(void) {
	if (!pthread_main_np()) return -1;
	return (int)CFRunLoopRunInMode(kCFRunLoopDefaultMode, 0, true);
}
*/
import "C"

//export PumpMainRunLoop
func PumpMainRunLoop() C.int {
	return C.kalam_pump_main_run_loop()
}
