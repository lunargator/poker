#pragma once

#include "../../include.hpp"
#include "kuhn_strategy.hpp"

class KuhnStrategy_Bluff : public KuhnStrategy {
private: 
    const string name = "bluff";
public:
    Strategy GetStrategy(const string &state) const override {
        return Normalize((state.back() == 'b' ? 4 : 2) * int(state[0] - '0') > (C - 1) ? Strategy{0, 1} : Strategy{4, 1}); 
    }
    const string GetName() const override { return name; }
};