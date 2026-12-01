package main

import "C"
import "os"

//export GetForce
func GetForce() *C.char { return C.CString("[" + os.Getenv("GOMTPFS_FORCE_IMAGECAPTURE") + "]") }

func main() {}
