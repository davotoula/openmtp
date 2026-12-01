#import <Foundation/Foundation.h>
#import <ImageCaptureCore/ImageCaptureCore.h>
#include <dlfcn.h>
// Same lookup as go-mtpfs#7's considerDevice: dlsym(RTLD_DEFAULT, "ICEnumerationPrioritizeTethering").
int main(void) {
    (void)[ICDeviceBrowser class]; // force ImageCaptureCore to load, as linking does in kalam
    NSString * __unsafe_unretained *p = (NSString * __unsafe_unretained *)dlsym(RTLD_DEFAULT, "ICEnumerationPrioritizeTethering");
    printf("dlsym(RTLD_DEFAULT) = %p\n", (void *)p);
    if (p && *p) printf("value = \"%s\"\n", [*p UTF8String]);
    void *h = dlopen("/System/Library/Frameworks/ImageCaptureCore.framework/ImageCaptureCore", RTLD_NOLOAD);
    printf("dlsym(framework handle) = %p\n", h ? dlsym(h, "ICEnumerationPrioritizeTethering") : NULL);
    Dl_info info; if (p && dladdr(p, &info)) printf("image = %s\n", info.dli_fname);
    return 0;
}
