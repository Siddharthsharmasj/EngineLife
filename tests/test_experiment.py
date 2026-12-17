import unittest
import numpy as np
from enginlife.experiment import polynomial_features, conformal_quantile, interval_metrics, standardizer

class TestExperiment(unittest.TestCase):
    def test_polynomial_order_and_count(self):
        X=np.array([[2.,3.,4.]])
        np.testing.assert_array_equal(polynomial_features(X),[[2,3,4,4,9,16,6,8,12]])
        self.assertEqual(polynomial_features(np.ones((2,24))).shape,(2,324))

    def test_finite_sample_quantile(self):
        self.assertEqual(conformal_quantile(np.arange(1.,53.)),48.)
        self.assertTrue(np.isinf(conformal_quantile([1.],.9)))

    def test_constant_feature(self):
        mean,std=standardizer(np.array([[1.,2.],[1.,4.]]))
        np.testing.assert_array_equal(mean,[1.,3.])
        np.testing.assert_array_equal(std,[1.,1.])

    def test_interval_score(self):
        cover,width,score=interval_metrics(np.array([10.,25.,-5.]), np.array([0.,0.,0.]),np.array([20.,20.,20.]))
        np.testing.assert_array_equal(cover,[True,False,False])
        np.testing.assert_allclose(width,[20,20,20])
        np.testing.assert_allclose(score,[20,120,120])

if __name__=="__main__":
    unittest.main()
