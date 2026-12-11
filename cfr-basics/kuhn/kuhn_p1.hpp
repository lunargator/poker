#pragma once

#include "../../include.hpp"
#include "kuhn_strategy.hpp"

class KuhnStrategy_P1 : public KuhnStrategy {
private: 
    const string name = "ev";
    int mask; 
public:
    Strategy GetStrategy(const string &state) const override {
        assert(state.size() == 2); 
        int cur = (state[1] == 'b' ? 1 : 0); 
        for(int c = 0; c < (state[0] - '0'); c++) cur += 2; 
        return ((1 << cur) & mask) ? Strategy{0, 1} : Strategy{1, 0}; 
    }
    const string GetName() const override { return name; }

    KuhnStrategy_P1(int mask) : mask(mask) {} 
};