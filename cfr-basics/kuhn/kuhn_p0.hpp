#pragma once

#include "../../include.hpp"
#include "kuhn_strategy.hpp"

class KuhnStrategy_P0 : public KuhnStrategy {
private: 
    const string name = "ev";
    int mask; 
public:
    Strategy GetStrategy(const string &state) const override {
        assert(state.size() == 1 || state.size() == 3); 
        int cur = 0; 
        for(int c = 0; c < (state[0] - '0'); c++) cur += 2; 
        if((1 << (cur + 1)) & mask || (state.size() == 3 && (1 << cur) & mask)) return Strategy{0, 1}; 
        return Strategy{1, 0}; 
    }
    const string GetName() const override { return name; }

    KuhnStrategy_P0(int mask) : mask(mask) {} 
};