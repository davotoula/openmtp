#import <Foundation/Foundation.h>
#import <ImageCaptureCore/ImageCaptureCore.h>
#include <pthread.h>

// Returns 1 if a block dispatched to the main queue ran within timeout_ms, 0 on timeout, -1 if called on main.
int probe_main_queue(int timeout_ms) {
    if (pthread_main_np()) return -1;
    dispatch_semaphore_t s = dispatch_semaphore_create(0);
    dispatch_async(dispatch_get_main_queue(), ^{ dispatch_semaphore_signal(s); });
    return dispatch_semaphore_wait(s, dispatch_time(DISPATCH_TIME_NOW, (int64_t)timeout_ms * NSEC_PER_MSEC)) ? 0 : 1;
}

@interface PB : NSObject <ICDeviceBrowserDelegate>
@property dispatch_semaphore_t s;
@property ICDeviceBrowser *b;
@end
@implementation PB
- (void)deviceBrowser:(ICDeviceBrowser *)browser didAddDevice:(ICDevice *)device moreComing:(BOOL)moreComing {}
- (void)deviceBrowser:(ICDeviceBrowser *)browser didRemoveDevice:(ICDevice *)device moreGoing:(BOOL)moreGoing {}
- (void)deviceBrowserDidEnumerateLocalDevices:(ICDeviceBrowser *)browser { dispatch_semaphore_signal(self.s); }
@end
static PB *pb;
// Returns number of camera devices + 1 if the ICDeviceBrowser finished enumerating local devices, 0 on timeout, -1 if on main.
int probe_ic_browser(int timeout_ms) {
    if (pthread_main_np()) return -1;
    dispatch_semaphore_t s = dispatch_semaphore_create(0);
    dispatch_async(dispatch_get_main_queue(), ^{
        pb = [PB new]; pb.s = s; pb.b = [ICDeviceBrowser new]; pb.b.delegate = pb;
        pb.b.browsedDeviceTypeMask = (ICDeviceTypeMask)(ICDeviceTypeMaskCamera | ICDeviceLocationTypeMaskLocal);
        [pb.b start];
    });
    if (dispatch_semaphore_wait(s, dispatch_time(DISPATCH_TIME_NOW, (int64_t)timeout_ms * NSEC_PER_MSEC))) return 0;
    __block int n = 0;
    dispatch_sync(dispatch_get_main_queue(), ^{ n = (int)pb.b.devices.count; [pb.b stop]; });
    return n + 1;
}
#include <CoreFoundation/CoreFoundation.h>
// Called synchronously on the host's JS (main) thread: run one non-blocking pass of the main run loop,
// which drains the main dispatch queue.
int probe_pump(void) {
    if (!pthread_main_np()) return -1;
    return (int)CFRunLoopRunInMode(kCFRunLoopDefaultMode, 0, true);
}
