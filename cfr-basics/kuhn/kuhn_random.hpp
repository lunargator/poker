#pragma once

#include "../../include.hpp"
#include "kuhn_strategy.hpp"

class KuhnStrategy_Random : public KuhnStrategy{ 
private: 
    const string name = "random"; 
public: 
    Strategy GetStrategy(const string &state) const override { return Normalize(Strategy{}); }
    const string GetName() const override { return name; }
};