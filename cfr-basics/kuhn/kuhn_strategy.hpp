#pragma once

#include "../../include.hpp"

class KuhnStrategy { 
    public: 
    static constexpr int N = 2; 
    static constexpr int C = 3; 

    using Strategy = array<double, N>;

    virtual Strategy GetStrategy(const string &state) const = 0;
    virtual const string GetName() const = 0;
    virtual double cfr(array<int, C> cards, string h, double p0, double p1) { return 0.0; }
    virtual double escfr(array<int, C> cards, string h, int player, mt19937 &rng) { return 0.0; }
    virtual void ds(double positiveDiscount, double negativeDiscount, double strategyDiscount)  { }

    virtual ~KuhnStrategy() = default;

    

    protected: 
    static Strategy Normalize(Strategy a) { 
        double sum = accumulate(a.begin(), a.end(), double{0}, [](double cur, double x) { return cur + max(double{0}, x); } ); 
        if(sum > 0) for_each(a.begin(), a.end(), [sum](double &x) { x = max(double{0}, x) / sum; }); 
        else for_each(a.begin(), a.end(), [](double &x) { x = double{1} / N; }); 
        return a; 
    }
};