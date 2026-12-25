# Building the engine alone

Run 1, 2026-12-25 22:08 UTC, 4 processors, engine ac27cdef9f6b34eb0df0842974001cc4fcca4dbc.

- Getting the code: 3 minutes
- Building: 70 minutes
- Standard test (JetStream): 2 minutes

```
 resource/capa used(err)  wait-avg |   s m |  serv-avg |   s m |
   localexec/4   2817(0) 20m09.67s |▂▂▂▂▂██|     6.01s |▂▄▇██▂ |
shutdown cloud logging/monitoring done 10.339µs

1h10m35.81s Build Succeeded: 2897 steps - 0.68/s
engine version 15.9.128.73

Overall Worst-Time                              27.38 ms 
Overall Average-Time                            18.46 ms 
Overall Stdlib-Time                            567.89 ms 
Overall MainRun-Time                          4110.53 ms 

Overall Score                                  158.50 pts
Overall Wall-Time                             120339.58 ms 

```
