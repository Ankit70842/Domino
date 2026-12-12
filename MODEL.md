# Domino mathematics
Each node is a deviation from baseline in [-1,1], displayed as percent. History before tick 0 is zero. At tick 0 apply one signed shock to its target. For ticks 1 through 24 compute simultaneously
x_i(t) = clamp(0.45 x_i(t-1) + 0.5 sum_e(w_e x_source(t-1-delay_e)) / max(1,sum_e |w_e|), -1,1)
over incoming edges in array order. Signed strengths lie in [-1,1]. Delay is 0..8 extra whole ticks. Zero means next tick, never a same-tick dependency. Even self-links and cycles contract the maximum absolute history by at least 5% every nine ticks once the shock passes. Reject non-finite inputs and invalid references before simulation. These are illustrative models, not validated predictions.
