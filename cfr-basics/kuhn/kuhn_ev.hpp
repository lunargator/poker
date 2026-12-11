#pragma once

#include "../../include.hpp"
#include "kuhn_strategy.hpp"

class KuhnStrategy_EV : public KuhnStrategy {
private: 
    const string name = "ev";
public:
    Strategy GetStrategy(const string &state) const override {
        return (state.back() == 'b' ? 4 : 2) * int(state[0] - '0') > (C - 1) ? Strategy{0, 1} : Strategy{1, 0}; 
    }
    const string GetName() const override { return name; }
};